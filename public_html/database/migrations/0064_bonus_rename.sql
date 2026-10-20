-- @allow-update
-- «پاداش خلق ارزش» is called just «پاداش» (ledger account 6112 and the permission label).
UPDATE fin_categories SET name = 'پاداش' WHERE code = '6112' AND name = 'پاداش خلق ارزش';
UPDATE app_permissions SET label = 'پاداش' WHERE perm_key = 'bonus' AND label = 'پاداش خلق ارزش';
