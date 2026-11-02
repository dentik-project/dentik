-- Per-user saved table filters / date ranges (stored on the server so they follow the person across browsers and devices).
ALTER TABLE users ADD COLUMN IF NOT EXISTS ui_filters MEDIUMTEXT NULL;
