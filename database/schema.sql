-- VIP Holdings MySQL Schema (Tabular / Relational)
-- Compatible with MySQL 8.0+ / MariaDB (Hostinger)

CREATE DATABASE IF NOT EXISTS vip_holdings_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE vip_holdings_db;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(191) NOT NULL UNIQUE,
  mobile_number VARCHAR(30) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin', 'admin', 'user') NOT NULL DEFAULT 'user',
  referral_code VARCHAR(50) NULL UNIQUE,
  referred_by VARCHAR(50) NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  otp_code VARCHAR(10) NULL,
  otp_expires_at DATETIME NULL,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_secret VARCHAR(128) NULL,
  pending_two_factor_secret VARCHAR(128) NULL,
  status ENUM('pending', 'active', 'suspended') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_referral (referral_code),
  INDEX idx_users_referred_by (referred_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_api_keys (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  key_id VARCHAR(64) NOT NULL UNIQUE,
  label VARCHAR(100) NOT NULL,
  api_key_hash VARCHAR(255) NOT NULL,
  api_key_prefix VARCHAR(32) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_uak_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_payout_accounts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  account_id VARCHAR(64) NOT NULL UNIQUE,
  method VARCHAR(40) NOT NULL,
  account_name VARCHAR(120) NOT NULL,
  account_number VARCHAR(120) NOT NULL,
  bank_name VARCHAR(120) NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_upa_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS packages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  price_usd DECIMAL(12, 2) NOT NULL,
  starting_rate DECIMAL(6, 3) NOT NULL,
  max_rate DECIMAL(6, 3) NOT NULL,
  increment_days INT UNSIGNED NOT NULL DEFAULT 5,
  max_earning_pct DECIMAL(6, 2) NOT NULL DEFAULT 300.00,
  has_custom_rules TINYINT(1) NOT NULL DEFAULT 0,
  custom_min_withdraw_usd DECIMAL(10, 2) NULL,
  custom_max_earning_pct DECIMAL(6, 2) NULL,
  allow_custom_amount TINYINT(1) NOT NULL DEFAULT 0,
  min_amount_usd DECIMAL(12, 2) NULL,
  max_amount_usd DECIMAL(12, 2) NULL,
  has_limited_slots TINYINT(1) NOT NULL DEFAULT 0,
  max_slots INT UNSIGNED NULL,
  displayed_used_slots INT UNSIGNED NOT NULL DEFAULT 0,
  has_purchase_period TINYINT(1) NOT NULL DEFAULT 0,
  purchase_start_date DATE NULL,
  purchase_end_date DATE NULL,
  is_popular TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_packages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uid VARCHAR(40) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NULL,
  username VARCHAR(60) NOT NULL,
  package_id BIGINT UNSIGNED NULL,
  package_slug VARCHAR(60) NOT NULL,
  package_name VARCHAR(80) NOT NULL,
  amount_usd DECIMAL(12, 2) NOT NULL,
  starting_rate DECIMAL(6, 3) NOT NULL,
  max_rate DECIMAL(6, 3) NOT NULL,
  increment_days INT UNSIGNED NOT NULL DEFAULT 5,
  max_earning_pct DECIMAL(6, 2) NOT NULL DEFAULT 300.00,
  max_earning_usd DECIMAL(12, 2) NOT NULL,
  min_withdraw_usd DECIMAL(10, 2) NOT NULL DEFAULT 5.00,
  current_rate DECIMAL(6, 3) NOT NULL,
  streak_days INT UNSIGNED NOT NULL DEFAULT 1,
  days_elapsed INT UNSIGNED NOT NULL DEFAULT 0,
  total_earned_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  available_profit_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  payment_method VARCHAR(40) NOT NULL,
  payment_reference VARCHAR(128) NULL,
  receiving_account_label VARCHAR(160) NULL,
  fee_pct DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
  fee_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_due_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  receipt_image LONGTEXT NULL,
  status ENUM('pending_approval', 'active', 'completed', 'rejected') NOT NULL DEFAULT 'pending_approval',
  activated_at DATETIME NULL,
  last_accrual_at DATETIME NULL,
  next_accrual_at DATETIME NULL,
  completed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_up_username_status (username, status),
  INDEX idx_up_user_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS referral_bonuses (
  id VARCHAR(64) PRIMARY KEY,
  user_package_uid VARCHAR(40) NOT NULL,
  package_name VARCHAR(80) NOT NULL,
  source_username VARCHAR(60) NOT NULL,
  beneficiary_username VARCHAR(60) NOT NULL,
  beneficiary_code VARCHAR(50) NULL,
  level TINYINT UNSIGNED NOT NULL,
  bonus_pct DECIMAL(5, 2) NOT NULL,
  bonus_usd DECIMAL(12, 2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_pkg_level (user_package_uid, level),
  INDEX idx_rb_beneficiary (beneficiary_username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS referral_clicks (
  referral_code VARCHAR(50) PRIMARY KEY,
  click_count INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS withdrawals (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(60) NOT NULL,
  package_uid VARCHAR(40) NOT NULL,
  package_name VARCHAR(80) NOT NULL,
  amount_usd DECIMAL(12, 2) NOT NULL,
  payout_method VARCHAR(40) NOT NULL,
  payout_account VARCHAR(255) NOT NULL,
  fee_pct DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
  fee_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  net_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  fee_php DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_fee_php DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  gross_php DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  net_php DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  php_rate DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
  rate_source VARCHAR(60) NULL,
  rate_locked_at DATETIME NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'pending',
  previous_rate DECIMAL(6, 3) NULL,
  reset_rate DECIMAL(6, 3) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_w_username (username),
  INDEX idx_w_package_uid (package_uid),
  INDEX idx_w_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receiving_methods (
  method_key VARCHAR(40) PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  account_name VARCHAR(120) NULL,
  account_number VARCHAR(120) NULL,
  wallet_address VARCHAR(191) NULL,
  network VARCHAR(60) NULL,
  qr_image LONGTEXT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS developer_fees (
  package_uid VARCHAR(40) PRIMARY KEY,
  fee_pct DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
  fee_usd DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(40) NOT NULL DEFAULT 'pending',
  receipt_image LONGTEXT NULL,
  reference_note VARCHAR(255) NULL,
  submitted_by VARCHAR(60) NULL,
  submitted_at DATETIME NULL,
  approved_by VARCHAR(60) NULL,
  approved_at DATETIME NULL,
  rejected_by VARCHAR(60) NULL,
  rejected_at DATETIME NULL,
  rejection_reason VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leadership_bonuses (
  id VARCHAR(64) PRIMARY KEY,
  user_package_uid VARCHAR(40) NOT NULL,
  package_name VARCHAR(80) NOT NULL,
  source_username VARCHAR(60) NOT NULL,
  beneficiary_username VARCHAR(60) NOT NULL,
  role_type VARCHAR(30) NOT NULL,
  bonus_pct DECIMAL(5, 2) NOT NULL,
  bonus_usd DECIMAL(12, 2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_lb_beneficiary (beneficiary_username),
  INDEX idx_lb_pkg (user_package_uid)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leadership_ranks (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rank_key VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  gsv_quota DECIMAL(14, 2) NOT NULL,
  bonus_pct DECIMAL(5, 2) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vip_projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  risk_level ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'low',
  name VARCHAR(120) NOT NULL DEFAULT '',
  url VARCHAR(500) NOT NULL,
  logo_path LONGTEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vp_risk (risk_level)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
