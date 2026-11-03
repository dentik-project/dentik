-- Link between an advertisement (ads / mkt_ads) and the payment document that is posted automatically for its cost (category «تبلیغات»).
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS ad_ref VARCHAR(24) NULL;
