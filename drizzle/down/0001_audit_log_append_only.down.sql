-- Reverts 0001_audit_log_append_only.
DROP TRIGGER IF EXISTS audit_log_no_truncate ON audit_log;
DROP TRIGGER IF EXISTS audit_log_guard_trg ON audit_log;
DROP FUNCTION IF EXISTS audit_log_guard();
