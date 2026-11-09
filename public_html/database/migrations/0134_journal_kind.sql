-- سند افتتاحیهٔ هر سال مالی یک سند دستیِ قابل ویرایش است؛ ستون kind آن را از بقیه جدا می‌کند ('opening'). NULL = سند دستی معمولی.
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NULL;
