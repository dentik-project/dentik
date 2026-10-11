-- Bigger process-run payload (0032). One new column only; nothing existing changes.
--  activity_logs.result is TEXT (64 KB): a service/process run with many steps and fields grew past it and its saves failed
--  («خدمات» could not be saved). A run larger than ~60 KB is now stored in result_big (MEDIUMTEXT, 16 MB) and result keeps a small
--  stub with its status, so searches on result («in_progress») still work. Readers use result_big when it is set.
ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS result_big MEDIUMTEXT NULL;
