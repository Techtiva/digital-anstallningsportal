-- Performance indexes for high-traffic queries
-- Run with: mysql -u <user> -p <database> < migrations/004_indexes.sql

-- Cases table indexes
ALTER TABLE employment_cases_new
  ADD INDEX IF NOT EXISTS idx_cases_created_by (created_by),
  ADD INDEX IF NOT EXISTS idx_cases_status_id (status_id),
  ADD INDEX IF NOT EXISTS idx_cases_case_number (case_number);

-- Users table indexes
ALTER TABLE users
  ADD INDEX IF NOT EXISTS idx_users_azure_id (azure_id),
  ADD INDEX IF NOT EXISTS idx_users_email (email);

-- Responsibility codes
ALTER TABLE responsibility_codes
  ADD INDEX IF NOT EXISTS idx_resp_codes_code (responsibility_code),
  ADD INDEX IF NOT EXISTS idx_resp_codes_user_active (user_id, active);

-- Notifications (badge count is a frequent query)
ALTER TABLE notifications
  ADD INDEX IF NOT EXISTS idx_notif_user_read (user_id, is_read),
  ADD INDEX IF NOT EXISTS idx_notif_user_created (user_id, created_at);

-- Employment details
ALTER TABLE employment_details
  ADD INDEX IF NOT EXISTS idx_emp_details_case_id (case_id),
  ADD INDEX IF NOT EXISTS idx_emp_details_employee_id (employee_id);

-- Accounting rows
ALTER TABLE accounting_rows
  ADD INDEX IF NOT EXISTS idx_accounting_case_id (case_id);

-- Case history
ALTER TABLE case_history
  ADD INDEX IF NOT EXISTS idx_history_case_id (case_id);
