-- Bigger process-run payload (0032). activity_logs.result was TEXT (64 KB): a service/process run with many steps and fields
-- grew past it and its saves failed («خدمات» could not be saved). Widened to MEDIUMTEXT (16 MB); no data changes.
ALTER TABLE activity_logs MODIFY COLUMN result MEDIUMTEXT NULL;
