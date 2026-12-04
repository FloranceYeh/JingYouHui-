ALTER TABLE `User` ADD COLUMN `sharedDemo` BOOLEAN NOT NULL DEFAULT false;

-- Mark existing seed accounts, excluding users created by admission review.
UPDATE `User` u
LEFT JOIN `AdmissionApplication` a
  ON a.schoolId = u.schoolId AND a.studentId = u.studentId
SET u.sharedDemo = true
WHERE a.id IS NULL AND (
  (u.schoolId = 1 AND u.studentId IN ('20250001', '20250002', '20250003'))
  OR (u.schoolId IN (1, 2, 3) AND u.studentId = '20259999')
);
