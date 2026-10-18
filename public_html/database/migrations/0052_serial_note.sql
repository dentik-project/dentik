-- Serial numbers get a free-text note (where the unit physically is: showroom, workshop, office …).
ALTER TABLE product_serials ADD COLUMN IF NOT EXISTS note VARCHAR(255) NULL;
