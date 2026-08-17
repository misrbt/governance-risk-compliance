-- Replace the compliance-claim flag with a richer, user-facing progress status
-- so Audit/Compliance can see Complied / In Progress / Not Applicable at a glance.
ALTER TABLE `finding_responses` ADD COLUMN `response_status` ENUM('COMPLIED', 'IN_PROGRESS', 'NOT_APPLICABLE') NOT NULL DEFAULT 'COMPLIED';

UPDATE `finding_responses` SET `response_status` = IF(`is_compliance_claim` = 1, 'COMPLIED', 'IN_PROGRESS');

ALTER TABLE `finding_responses` DROP COLUMN `is_compliance_claim`;
