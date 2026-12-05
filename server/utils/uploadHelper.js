const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

/**
 * Saves a base64 data URL image to <root>/uploads/ and returns its public /uploads/<filename> path.
 * If the input is already a /uploads/... path or empty, returns it unchanged.
 */
function saveBase64Image(input, prefix = 'img') {
  if (!input || typeof input !== 'string') return input || null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  const match = trimmed.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return trimmed;

  // In production (e.g. Hostinger Git deploy), persist the base64 data URL directly
  // in MySQL LONGTEXT columns so redeploys never wipe uploaded logos, QR codes, or receipts.
  if (process.env.NODE_ENV === 'production') {
    return trimmed;
  }

  ensureUploadsDir();
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

module.exports = {
  UPLOADS_DIR,
  ensureUploadsDir,
  saveBase64Image,
};
