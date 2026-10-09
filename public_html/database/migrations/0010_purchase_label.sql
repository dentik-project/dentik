-- @allow-update
-- «فاکتور خرید» is called «خرید» everywhere in the app, so the Roles page says the same. Label only.
UPDATE app_permissions SET label = 'ثبت و ویرایش خرید' WHERE perm_key = 'purchasing__record';
