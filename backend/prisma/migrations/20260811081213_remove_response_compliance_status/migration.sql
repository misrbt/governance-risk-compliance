-- Personnel replies no longer self-declare a compliance status; only the
-- Audit/Compliance officer's review verdict determines finding status.
ALTER TABLE `finding_responses` DROP COLUMN `complianceStatus`;
