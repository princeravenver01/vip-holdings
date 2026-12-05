const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { dbDriver, getPool } = require('../config/db');
const userRepo = require('../repositories/userRepository');
const totp = require('../utils/totp');
const mailer = require('../utils/mailer');

const router = express.Router();

// Holds unverified registrations until OTP is verified (persisted in MySQL pending_registrations table / dev JSON)
const DEV_PENDING_PATH = path.join(__dirname, '..', 'data', 'dev-pending-registrations.json');
const pendingRegistrations = new Map();

async function ensurePendingRegistrationsTable(pool) {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS pending_registrations (
      email VARCHAR(191) PRIMARY KEY,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      username VARCHAR(60) NOT NULL,
      mobile_number VARCHAR(30) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      referred_by VARCHAR(50) NULL,
      otp_code VARCHAR(10) NOT NULL,
      otp_expires_at BIGINT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pr_username (username)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function loadPendingRegistrations() {
  if (dbDriver === 'mysql') {
    const pool = getPool();
    if (pool) {
      try {
        await ensurePendingRegistrationsTable(pool);
        const [rows] = await pool.execute('SELECT * FROM pending_registrations');
        pendingRegistrations.clear();
        for (const r of rows) {
          pendingRegistrations.set(r.email, {
            firstName: r.first_name,
            lastName: r.last_name,
            username: r.username,
            email: r.email,
            mobileNumber: r.mobile_number,
            passwordHash: r.password_hash,
            referredBy: r.referred_by || null,
            otpCode: r.otp_code,
            otpExpiresAt: Number(r.otp_expires_at),
          });
        }
        return pendingRegistrations;
      } catch (err) {
        console.warn('loadPendingRegistrations MySQL warning:', err.message);
      }
    }
  }
  try {
    if (fs.existsSync(DEV_PENDING_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_PENDING_PATH, 'utf8'));
      pendingRegistrations.clear();
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          pendingRegistrations.set(k, v);
        }
      }
    }
  } catch (err) {
    console.warn('loadPendingRegistrations file warning:', err.message);
  }
  return pendingRegistrations;
}

async function savePendingRegistrations() {
  if (dbDriver === 'mysql') {
    const pool = getPool();
    if (pool) {
      const conn = await pool.getConnection();
      try {
        await ensurePendingRegistrationsTable(conn);
        await conn.beginTransaction();
        await conn.execute('DELETE FROM pending_registrations');
        for (const [email, entry] of pendingRegistrations.entries()) {
          await conn.execute(
            `INSERT INTO pending_registrations
             (email, first_name, last_name, username, mobile_number, password_hash, referred_by, otp_code, otp_expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              email,
              entry.firstName || '',
              entry.lastName || '',
              entry.username || '',
              entry.mobileNumber || '',
              entry.passwordHash || '',
              entry.referredBy || null,
              entry.otpCode || '',
              Number(entry.otpExpiresAt || 0),
            ]
          );
        }
        await conn.commit();
        return;
      } catch (err) {
        await conn.rollback();
        console.warn('savePendingRegistrations MySQL warning:', err.message);
      } finally {
        conn.release();
      }
    }
  }
  const obj = Object.fromEntries(pendingRegistrations.entries());
  try {
    fs.mkdirSync(path.dirname(DEV_PENDING_PATH), { recursive: true });
    fs.writeFileSync(DEV_PENDING_PATH, JSON.stringify(obj, null, 2), 'utf8');
  } catch (err) {
    console.warn('savePendingRegistrations file warning:', err.message);
  }
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function getOtpExpiry() {
  return new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
}

router.get('/check-username', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
      return res.json({
        available: false,
        reason: 'invalid',
        message: '3-30 chars (letters, numbers, _, ., -)',
      });
    }

    const existing = await userRepo.findByUsername(username);
    if (existing) {
      return res.json({
        available: false,
        reason: 'taken',
        message: 'Username is already taken',
      });
    }

    return res.json({
      available: true,
      message: 'Username is available',
    });
  } catch (err) {
    console.error('Check username error:', err);
    return res.status(500).json({ available: false, message: 'Unable to check username' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      username,
      email,
      mobileNumber,
      password,
      confirmPassword,
      referralCode,
    } = req.body || {};

    if (
      !firstName?.trim() ||
      !lastName?.trim() ||
      !username?.trim() ||
      !email?.trim() ||
      !mobileNumber?.trim() ||
      !password ||
      !confirmPassword
    ) {
      return res.status(400).json({
        message: 'Please fill in all required fields.',
      });
    }

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      return res.status(400).json({
        message: 'Username must be 3-30 characters (letters, numbers, _, ., -).',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: 'Passwords do not match.',
      });
    }

    const existing = await userRepo.findByEmailOrUsername(email, username);
    if (existing) {
      if (existing.email_verified) {
        const conflictField =
          existing.email.toLowerCase() === email.trim().toLowerCase()
            ? 'Email address'
            : 'Username';
        return res.status(409).json({
          message: `${conflictField} is already registered.`,
        });
      }
      // Clean up any stale unverified row from prior attempts
      await userRepo.deleteUnverifiedUser(email, username);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiry();
    const normalizedEmail = email.trim().toLowerCase();

    await loadPendingRegistrations();
    pendingRegistrations.set(normalizedEmail, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      username: username.trim(),
      email: normalizedEmail,
      mobileNumber: mobileNumber.trim(),
      passwordHash,
      referredBy: referralCode ? referralCode.trim() : null,
      otpCode,
      otpExpiresAt,
      createdAt: new Date().toISOString(),
    });
    await savePendingRegistrations();

    try {
      await mailer.sendOtpEmail({
        to: normalizedEmail,
        fullName: `${firstName.trim()} ${lastName.trim()}`.trim() || username.trim(),
        otpCode,
        purpose: 'Account Activation',
      });
    } catch (mailErr) {
      pendingRegistrations.delete(normalizedEmail);
      await savePendingRegistrations();
      await savePendingRegistrations();
      console.error('Register OTP email failed:', mailErr.message);
      return res.status(500).json({
        message: `Unable to send verification OTP email: ${mailErr.message}`,
      });
    }

    return res.status(201).json({
      message: 'Verification OTP sent. Please verify your email to complete registration.',
      requiresOtp: true,
      emailSent: true,
      user: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: username.trim(),
        email: normalizedEmail,
        role: 'user',
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({
      message: 'Unable to complete registration. Please try again.',
    });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body || {};

    if (!email?.trim() || !otp?.trim()) {
      return res.status(400).json({
        message: 'Email and 6-digit OTP are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    await loadPendingRegistrations();
    const pending = pendingRegistrations.get(normalizedEmail);

    if (pending) {
      if (pending.otpCode !== otp.trim()) {
        return res.status(400).json({
          message: 'Invalid verification code. Please check and try again.',
        });
      }
      if (pending.otpExpiresAt && new Date(pending.otpExpiresAt) < new Date()) {
        return res.status(400).json({
          message: 'Verification code has expired. Please request a new one.',
        });
      }

      // Create user in database ONLY after OTP is verified
      await userRepo.deleteUnverifiedUser(pending.email, pending.username);
      const created = await userRepo.createUser({
        firstName: pending.firstName,
        lastName: pending.lastName,
        username: pending.username,
        email: pending.email,
        mobileNumber: pending.mobileNumber,
        passwordHash: pending.passwordHash,
        referredBy: pending.referredBy,
        otpCode: null,
        otpExpiresAt: null,
        emailVerified: 1,
        status: 'active',
      });
      pendingRegistrations.delete(normalizedEmail);
      await savePendingRegistrations();

      return res.json({
        message: 'Email verified successfully. Your VIP Holdings account is now active.',
        verified: true,
        user: {
          id: created.id,
          firstName: created.first_name,
          lastName: created.last_name,
          username: created.username,
          email: created.email,
          role: created.role,
          referralCode: created.referral_code,
          status: created.status,
        },
      });
    }

    const result = await userRepo.verifyUserOtp(email, otp);

    if (!result.ok) {
      const statusMap = {
        USER_NOT_FOUND: 404,
        INVALID_OTP: 400,
        OTP_EXPIRED: 400,
      };
      const messageMap = {
        USER_NOT_FOUND: 'Account not found for this email.',
        INVALID_OTP: 'Invalid verification code. Please check and try again.',
        OTP_EXPIRED: 'Verification code has expired. Please request a new one.',
      };
      return res.status(statusMap[result.reason] || 400).json({
        message: messageMap[result.reason] || 'Verification failed.',
      });
    }

    return res.json({
      message: 'Email verified successfully. Your VIP Holdings account is now active.',
      verified: true,
      user: {
        id: result.user.id,
        firstName: result.user.first_name,
        lastName: result.user.last_name,
        username: result.user.username,
        email: result.user.email,
        role: result.user.role,
        referralCode: result.user.referral_code,
        status: result.user.status,
      },
    });
  } catch (err) {
    console.error('Verify OTP error:', err);
    return res.status(500).json({
      message: 'Unable to verify OTP. Please try again.',
    });
  }
});

router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email?.trim()) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiry();
    await loadPendingRegistrations();
    const pending = pendingRegistrations.get(normalizedEmail);

    if (pending) {
      pending.otpCode = otpCode;
      pending.otpExpiresAt = otpExpiresAt;
      await savePendingRegistrations();
      await mailer.sendOtpEmail({
        to: pending.email,
        fullName: `${pending.firstName} ${pending.lastName}`.trim() || pending.username,
        otpCode,
        purpose: 'Account Activation',
      });
      return res.json({
        message: 'A new verification code has been sent to your email.',
      });
    }

    const user = await userRepo.updateOtp(email, otpCode, otpExpiresAt);
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    await mailer.sendOtpEmail({
      to: user.email,
      fullName: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
      otpCode,
      purpose: 'Account Activation',
    });

    return res.json({
      message: 'A new verification code has been sent to your email.',
    });
  } catch (err) {
    console.error('Resend OTP error:', err);
    return res.status(500).json({ message: `Unable to resend OTP: ${err.message}` });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { identifier, password, totpCode, masterOnly } = req.body || {};
    if (!identifier?.trim() || !password) {
      return res.status(400).json({ message: 'Email/username and password are required.' });
    }

    const existing = await userRepo.findByEmailOrUsername(identifier, identifier);
    if (!existing) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const fullUser = await userRepo.findByEmail(existing.email);
    const valid = await bcrypt.compare(password, fullUser.password_hash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    if (!fullUser.email_verified) {
      return res.status(403).json({
        message: 'Please verify your email OTP before logging in.',
        requiresOtp: true,
        email: fullUser.email,
      });
    }

    if (fullUser.status === 'suspended') {
      return res.status(403).json({
        message: 'Your account has been suspended. Please contact support.',
      });
    }

    if (masterOnly && fullUser.role !== 'super_admin') {
      return res.status(403).json({
        message: 'Access denied. Master Admin (super_admin) clearance required.',
      });
    }

    if (fullUser.two_factor_enabled && fullUser.two_factor_secret) {
      if (!totpCode || !String(totpCode).trim()) {
        return res.status(403).json({
          message: 'Please enter the 6-digit code from Google Authenticator.',
          requires2fa: true,
        });
      }
      if (!totp.verifyTotp(fullUser.two_factor_secret, totpCode)) {
        return res.status(401).json({
          message: 'Invalid Google Authenticator code.',
          requires2fa: true,
        });
      }
    }

    return res.json({
      message: 'Login successful.',
      user: {
        id: fullUser.id,
        firstName: fullUser.first_name,
        lastName: fullUser.last_name,
        username: fullUser.username,
        email: fullUser.email,
        role: fullUser.role,
        referralCode: fullUser.referral_code,
        status: fullUser.status,
        twoFactorEnabled: Boolean(fullUser.two_factor_enabled),
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Unable to sign in. Please try again.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email?.trim()) {
      return res.status(400).json({ message: 'Please enter your registered email address.' });
    }

    const user = await userRepo.findByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email address.' });
    }

    const otpCode = generateOtp();
    await userRepo.updateOtp(email, otpCode, getOtpExpiry());

    await mailer.sendOtpEmail({
      to: user.email,
      fullName: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
      otpCode,
      purpose: 'Password Reset',
    });

    return res.json({
      message: 'Password reset code sent to your email.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ message: 'Unable to process password reset request.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body || {};
    if (!email?.trim() || !otp?.trim() || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'All fields are required.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const user = await userRepo.findByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }
    if (!user.otp_code || user.otp_code !== otp.trim()) {
      return res.status(400).json({ message: 'Invalid verification code.' });
    }
    if (user.otp_expires_at && new Date(user.otp_expires_at) < new Date()) {
      return res.status(400).json({ message: 'Verification code has expired.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await userRepo.updatePassword(email, passwordHash);

    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Unable to reset password.' });
  }
});

// Request Email OTP for sensitive account settings changes
router.post('/request-otp', async (req, res) => {
  try {
    const { username, email, purpose } = req.body || {};
    const user = username
      ? await userRepo.findByUsername(username)
      : await userRepo.findByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }
    const otpCode = generateOtp();
    await userRepo.updateOtp(user.email, otpCode, getOtpExpiry());
    await mailer.sendOtpEmail({
      to: user.email,
      fullName: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username,
      otpCode,
      purpose: purpose || 'Security Verification',
    });
    return res.json({
      message: `Verification OTP sent to ${user.email}.`,
    });
  } catch (err) {
    console.error('Request OTP error:', err);
    return res.status(500).json({ message: 'Unable to send verification OTP.' });
  }
});

// Update Full Name & Email Address (requires Email OTP)
router.post('/profile', async (req, res) => {
  try {
    const { username, fullName, email, otp } = req.body || {};
    if (!username || !fullName?.trim() || !email?.trim() || !otp?.trim()) {
      return res.status(400).json({ message: 'Full name, email, and verification OTP are required.' });
    }

    const emailNormalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalized)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existingUser = await userRepo.findByUsername(username);
    if (!existingUser) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    if (emailNormalized !== existingUser.email.toLowerCase()) {
      const conflict = await userRepo.findByEmail(emailNormalized);
      if (conflict && conflict.username.toLowerCase() !== existingUser.username.toLowerCase()) {
        return res.status(409).json({ message: 'That email address is already registered to another account.' });
      }
    }

    const otpCheck = await userRepo.verifyStoredOtp(username, otp);
    if (!otpCheck.ok) {
      return res.status(400).json({
        message: otpCheck.reason === 'expired' ? 'OTP has expired.' : 'Invalid Email OTP code.',
      });
    }

    const parts = fullName.trim().split(/\s+/);
    const firstName = parts[0] || existingUser.first_name;
    const lastName = parts.slice(1).join(' ') || existingUser.last_name || '';

    const updated = await userRepo.updateProfile({
      username,
      firstName,
      lastName,
      email: emailNormalized,
    });

    return res.json({
      message: 'Profile updated successfully.',
      user: {
        id: updated.id,
        firstName: updated.first_name,
        lastName: updated.last_name,
        username: updated.username,
        email: updated.email,
        role: updated.role,
        referralCode: updated.referral_code,
        status: updated.status,
        twoFactorEnabled: Boolean(updated.two_factor_enabled),
      },
    });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ message: 'Unable to update profile.' });
  }
});

// Google Authenticator 2FA Setup / Verify / Disable
router.get('/2fa/status', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    const user = await userRepo.findByUsername(username);
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    return res.json({ enabled: Boolean(user.two_factor_enabled) });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to fetch 2FA status.' });
  }
});

router.post('/2fa/setup', async (req, res) => {
  try {
    const { username } = req.body || {};
    const user = await userRepo.findByUsername(username);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const secret = totp.generateBase32Secret();
    await userRepo.setPendingTwoFactorSecret(username, secret);
    const otpauthUrl = totp.buildOtpAuthUrl({
      issuer: 'VIP Holdings',
      accountName: user.email || user.username,
      secret,
    });
    return res.json({ secret, otpauthUrl });
  } catch (err) {
    console.error('2FA setup error:', err);
    return res.status(500).json({ message: 'Unable to initialize Google Authenticator setup.' });
  }
});

router.post('/2fa/verify', async (req, res) => {
  try {
    const { username, token } = req.body || {};
    const user = await userRepo.findByUsername(username);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const secret = user.pending_two_factor_secret || user.two_factor_secret;
    if (!secret) {
      return res.status(400).json({ message: 'Please start 2FA setup first.' });
    }
    if (!totp.verifyTotp(secret, token)) {
      return res.status(400).json({ message: 'Invalid 6-digit Google Authenticator code.' });
    }

    await userRepo.setTwoFactor(username, { enabled: true, secret });
    return res.json({ message: 'Google Authenticator 2FA is now enabled.', enabled: true });
  } catch (err) {
    console.error('2FA verify error:', err);
    return res.status(500).json({ message: 'Unable to verify 2FA code.' });
  }
});

router.post('/2fa/disable', async (req, res) => {
  try {
    const { username, token } = req.body || {};
    const user = await userRepo.findByUsername(username);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    if (user.two_factor_enabled && user.two_factor_secret) {
      if (!totp.verifyTotp(user.two_factor_secret, token)) {
        return res.status(400).json({ message: 'Enter a valid 6-digit Google Authenticator code to disable 2FA.' });
      }
    }
    await userRepo.setTwoFactor(username, { enabled: false });
    return res.json({ message: 'Two-Factor Authentication disabled.', enabled: false });
  } catch (err) {
    console.error('2FA disable error:', err);
    return res.status(500).json({ message: 'Unable to disable 2FA.' });
  }
});

// Exchange API Keys CRUD
router.get('/api-keys', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) return res.status(400).json({ message: 'Username is required.' });
    const items = await userRepo.getApiKeys(username);
    return res.json({ items });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to load API keys.' });
  }
});

router.post('/api-keys', async (req, res) => {
  try {
    const { username, exchange, label, apiKey, apiSecret } = req.body || {};
    if (!username || !apiKey?.trim() || !apiSecret?.trim()) {
      return res.status(400).json({ message: 'Exchange, API Key, and API Secret are required.' });
    }
    const item = await userRepo.addApiKey(username, { exchange, label, apiKey, apiSecret });
    if (!item) return res.status(404).json({ message: 'Account not found.' });
    return res.status(201).json({ message: 'API key added securely.', item });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to save API key.' });
  }
});

router.delete('/api-keys/:id', async (req, res) => {
  try {
    const username = String(req.query.username || req.body?.username || '').trim();
    if (!username) return res.status(400).json({ message: 'Username is required.' });
    const removed = await userRepo.deleteApiKey(username, req.params.id);
    if (!removed) return res.status(404).json({ message: 'API key not found.' });
    return res.json({ message: 'API key removed.' });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to delete API key.' });
  }
});

// Receiving Payout Accounts (USDT TRC20 & GCash) - OTP required to configure/update
router.get('/payout-accounts', async (req, res) => {
  try {
    const username = String(req.query.username || '').trim();
    if (!username) return res.status(400).json({ message: 'Username is required.' });
    const accounts = await userRepo.getPayoutAccounts(username);
    return res.json({ accounts });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to load receiving accounts.' });
  }
});

router.put('/payout-accounts', async (req, res) => {
  try {
    const { username, usdtWallet, gcashNumber, gcashName, gotymeAccount, gotymeName, mayaNumber, mayaName, otp } = req.body || {};
    if (!username) return res.status(400).json({ message: 'Username is required.' });
    if (!otp?.trim()) {
      return res.status(400).json({ message: 'Email OTP is required to configure or update receiving accounts.' });
    }

    const trimmedUsdt = String(usdtWallet || '').trim();
    const trimmedGcash = String(gcashNumber || '').trim();
    const trimmedGcashName = String(gcashName || '').trim();
    const trimmedGotyme = String(gotymeAccount || '').trim();
    const trimmedGotymeName = String(gotymeName || '').trim();
    const trimmedMaya = String(mayaNumber || '').trim();
    const trimmedMayaName = String(mayaName || '').trim();

    if (trimmedUsdt && !/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmedUsdt)) {
      return res.status(400).json({
        message: 'Please enter a valid USDT (TRC20) wallet address starting with T (34 characters).',
      });
    }
    if (trimmedGcash && !/^(09|\+639)\d{9}$/.test(trimmedGcash.replace(/\s|-/g, ''))) {
      return res.status(400).json({
        message: 'Please enter a valid PH GCash mobile number (e.g., 09171234567).',
      });
    }
    if (trimmedMaya && !/^(09|\+639)\d{9}$/.test(trimmedMaya.replace(/\s|-/g, ''))) {
      return res.status(400).json({
        message: 'Please enter a valid PH Maya mobile number (e.g., 09171234567).',
      });
    }

    const otpCheck = await userRepo.verifyStoredOtp(username, otp);
    if (!otpCheck.ok) {
      return res.status(400).json({
        message: otpCheck.reason === 'expired' ? 'OTP has expired.' : 'Invalid Email OTP code.',
      });
    }

    const accounts = await userRepo.updatePayoutAccounts(username, {
      usdtWallet: trimmedUsdt,
      gcashNumber: trimmedGcash.replace(/\s|-/g, ''),
      gcashName: trimmedGcashName,
      gotymeAccount: trimmedGotyme.replace(/\s|-/g, ''),
      gotymeName: trimmedGotymeName,
      mayaNumber: trimmedMaya.replace(/\s|-/g, ''),
      mayaName: trimmedMayaName,
    });
    return res.json({
      message: 'Receiving accounts updated successfully.',
      accounts,
    });
  } catch (err) {
    console.error('Update payout accounts error:', err);
    return res.status(500).json({ message: 'Unable to update receiving accounts.' });
  }
});

function signGoogleOnboardingToken(payload) {
  const secret = process.env.GOOGLE_AUTH_SECRET || process.env.SMTP_PASS || 'vaultx-google-secret';
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 30 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyGoogleOnboardingToken(token) {
  try {
    const [data, sig] = String(token || '').split('.');
    if (!data || !sig) return null;
    const secret = process.env.GOOGLE_AUTH_SECRET || process.env.SMTP_PASS || 'vaultx-google-secret';
    const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

const DEFAULT_GOOGLE_CLIENT_ID =
  '241137801639-4sub4h683fhd7ucn0sfa5rp3qh0lkc67.apps.googleusercontent.com';

router.get('/google-config', (_req, res) => {
  return res.json({
    clientId: process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID,
  });
});

router.post('/google', async (req, res) => {
  try {
    const { credential, totpCode } = req.body || {};
    if (!credential) {
      return res.status(400).json({ message: 'Google credential token is required.' });
    }

    const tokenRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!tokenRes.ok) {
      return res.status(401).json({ message: 'Invalid or expired Google sign-in token.' });
    }
    const payload = await tokenRes.json();
    const expectedAud = (process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim();
    if (expectedAud && payload.aud !== expectedAud) {
      return res.status(401).json({ message: 'Google token audience mismatch.' });
    }
    if (payload.email_verified !== 'true' && payload.email_verified !== true) {
      return res.status(400).json({ message: 'Your Google email address is not verified.' });
    }

    const email = String(payload.email || '').trim().toLowerCase();
    const existing = await userRepo.findByEmail(email);

    if (existing) {
      if (existing.email_verified) {
        if (existing.two_factor_enabled && existing.two_factor_secret) {
          if (!totpCode || !String(totpCode).trim()) {
            return res.status(403).json({
              message: 'Please enter the 6-digit code from Google Authenticator.',
              requires2fa: true,
            });
          }
          if (!totp.verifyTotp(existing.two_factor_secret, totpCode)) {
            return res.status(401).json({
              message: 'Invalid Google Authenticator code.',
              requires2fa: true,
            });
          }
        }
        return res.json({
          status: 'existing_user',
          message: 'Signed in with Google.',
          user: {
            id: existing.id,
            firstName: existing.first_name,
            lastName: existing.last_name,
            username: existing.username,
            email: existing.email,
            role: existing.role,
            referralCode: existing.referral_code,
            status: existing.status,
            twoFactorEnabled: Boolean(existing.two_factor_enabled),
          },
        });
      }
      await userRepo.deleteUnverifiedUser(email, existing.username);
    }

    const profile = {
      email,
      firstName: String(payload.given_name || '').trim(),
      lastName: String(payload.family_name || '').trim(),
      googleSub: String(payload.sub || ''),
    };
    const googleToken = signGoogleOnboardingToken(profile);

    return res.json({
      status: 'needs_onboarding',
      googleToken,
      profile,
    });
  } catch (err) {
    console.error('Google auth error:', err);
    return res.status(500).json({ message: 'Unable to authenticate with Google.' });
  }
});

router.post('/google/complete', async (req, res) => {
  try {
    const { googleToken, firstName, lastName, username, mobileNumber, referralCode } = req.body || {};
    const verifiedGoogle = verifyGoogleOnboardingToken(googleToken);
    if (!verifiedGoogle || !verifiedGoogle.email) {
      return res.status(401).json({
        message: 'Google verification session expired. Please click Continue with Google again.',
      });
    }

    if (!firstName?.trim() || !lastName?.trim() || !username?.trim() || !mobileNumber?.trim()) {
      return res.status(400).json({
        message: 'First name, last name, username, and mobile number are required.',
      });
    }
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      return res.status(400).json({
        message: 'Username must be 3–30 characters (letters, numbers, _, ., -).',
      });
    }

    const existing = await userRepo.findByEmailOrUsername(verifiedGoogle.email, username);
    if (existing) {
      if (existing.email_verified) {
        const conflictField =
          existing.email.toLowerCase() === verifiedGoogle.email.toLowerCase()
            ? 'Email address'
            : 'Username';
        return res.status(409).json({ message: `${conflictField} is already registered.` });
      }
      await userRepo.deleteUnverifiedUser(verifiedGoogle.email, username);
    }

    const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    const created = await userRepo.createUser({
      firstName,
      lastName,
      username,
      email: verifiedGoogle.email,
      mobileNumber,
      passwordHash: randomPasswordHash,
      referredBy: referralCode || null,
      otpCode: null,
      otpExpiresAt: null,
      emailVerified: 1,
      status: 'active',
    });

    return res.status(201).json({
      message: 'Account created with Google!',
      user: {
        id: created.id,
        firstName: created.first_name,
        lastName: created.last_name,
        username: created.username,
        email: created.email,
        role: created.role,
        referralCode: created.referral_code,
        status: created.status,
      },
    });
  } catch (err) {
    console.error('Google complete error:', err);
    return res.status(500).json({ message: 'Unable to complete Google registration.' });
  }
});

// Admin Members & Roles Governance
function formatAdminMember(u) {
  let payoutAccounts = { usdtWallet: '', gcashNumber: '', gcashName: '' };
  let apiKeysCount = 0;
  try {
    const p = typeof u.payout_accounts === 'string' ? JSON.parse(u.payout_accounts) : u.payout_accounts;
    if (p && typeof p === 'object') {
      payoutAccounts = {
        usdtWallet: p.usdtWallet || '',
        gcashNumber: p.gcashNumber || '',
        gcashName: p.gcashName || '',
      };
    }
  } catch {
    // ignore
  }
  try {
    const k = typeof u.api_keys === 'string' ? JSON.parse(u.api_keys) : u.api_keys;
    if (Array.isArray(k)) apiKeysCount = k.length;
  } catch {
    // ignore
  }
  return {
    id: u.id,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    email: u.email,
    mobileNumber: u.mobile_number || '',
    role: u.role,
    memberId: u.referral_code || 'N/A',
    referredBy: u.referred_by || '',
    status: u.status || 'active',
    twoFactorEnabled: Boolean(u.two_factor_enabled),
    payoutAccounts,
    apiKeysCount,
    createdAt: u.created_at,
  };
}

router.get('/admin/members', async (_req, res) => {
  try {
    const users = await userRepo.getAllUsers();
    return res.json({ items: users.map(formatAdminMember) });
  } catch (err) {
    return res.status(500).json({ message: 'Unable to load members.' });
  }
});

router.put('/admin/members/:username', async (req, res) => {
  try {
    const result = await userRepo.adminUpdateMember(req.params.username, req.body || {});
    if (!result.ok) {
      return res.status(result.status || 400).json({ message: result.message });
    }
    return res.json({
      message: `Updated @${result.user.username} successfully.`,
      item: formatAdminMember(result.user),
    });
  } catch (err) {
    console.error('Admin update member error:', err);
    return res.status(500).json({ message: err.message || 'Unable to update member.' });
  }
});

router.get('/admin/pending-otps', async (_req, res) => {
  try {
    await loadPendingRegistrations();
    const nowMs = Date.now();
    const items = [];
    for (const p of pendingRegistrations.values()) {
      const expMs = p.otpExpiresAt ? new Date(p.otpExpiresAt).getTime() : 0;
      items.push({
        email: p.email,
        username: p.username,
        firstName: p.firstName,
        lastName: p.lastName,
        mobileNumber: p.mobileNumber,
        otpCode: p.otpCode,
        otpExpiresAt: p.otpExpiresAt,
        createdAt: p.createdAt || null,
        isExpired: Boolean(expMs && expMs < nowMs),
        source: 'pending_registration',
      });
    }

    const users = await userRepo.getAllUsers();
    for (const u of users) {
      if (!u.email_verified && u.otp_code) {
        const expMs = u.otp_expires_at ? new Date(u.otp_expires_at).getTime() : 0;
        items.push({
          email: u.email,
          username: u.username,
          firstName: u.first_name,
          lastName: u.last_name,
          mobileNumber: u.mobile_number,
          otpCode: u.otp_code,
          otpExpiresAt: u.otp_expires_at,
          createdAt: u.created_at || null,
          isExpired: Boolean(expMs && expMs < nowMs),
          source: 'database',
        });
      }
    }

    items.sort(
      (a, b) =>
        new Date(b.createdAt || b.otpExpiresAt || 0).getTime() -
        new Date(a.createdAt || a.otpExpiresAt || 0).getTime()
    );

    return res.json({ items });
  } catch (err) {
    console.error('Admin pending OTPs error:', err);
    return res.status(500).json({ message: 'Unable to load pending registration OTPs.' });
  }
});

router.post('/admin/pending-otps/:email/regenerate', async (req, res) => {
  try {
    const normalizedEmail = decodeURIComponent(String(req.params.email || '')).trim().toLowerCase();
    const otpCode = generateOtp();
    const otpExpiresAt = getOtpExpiry();

    await loadPendingRegistrations();
    const pending = pendingRegistrations.get(normalizedEmail);
    if (pending) {
      pending.otpCode = otpCode;
      pending.otpExpiresAt = otpExpiresAt;
      await savePendingRegistrations();
      mailer
        .sendOtpEmail({
          to: pending.email,
          fullName: `${pending.firstName} ${pending.lastName}`.trim() || pending.username,
          otpCode,
          purpose: 'Account Activation',
        })
        .catch(() => {});
      return res.json({
        message: `New OTP generated for ${pending.email}.`,
        item: {
          email: pending.email,
          username: pending.username,
          firstName: pending.firstName,
          lastName: pending.lastName,
          mobileNumber: pending.mobileNumber,
          otpCode,
          otpExpiresAt,
          createdAt: pending.createdAt || null,
          isExpired: false,
        },
      });
    }

    const updated = await userRepo.updateOtp(normalizedEmail, otpCode, otpExpiresAt);
    if (!updated) {
      return res.status(404).json({ message: 'Pending registration not found.' });
    }

    mailer
      .sendOtpEmail({
        to: updated.email,
        fullName: `${updated.first_name || ''} ${updated.last_name || ''}`.trim() || updated.username,
        otpCode,
        purpose: 'Account Activation',
      })
      .catch(() => {});

    return res.json({
      message: `New OTP generated for ${updated.email}.`,
      item: {
        email: updated.email,
        username: updated.username,
        firstName: updated.first_name,
        lastName: updated.last_name,
        mobileNumber: updated.mobile_number,
        otpCode,
        otpExpiresAt,
        createdAt: updated.created_at || null,
        isExpired: false,
      },
    });
  } catch (err) {
    console.error('Regenerate OTP error:', err);
    return res.status(500).json({ message: 'Unable to regenerate OTP.' });
  }
});

module.exports = router;

