-- @allow-update
-- Naming: the website «گفتگو» is now «چت بات» everywhere (permission labels and report names too); the internal user chat is «دن‌چَت».
UPDATE app_permissions SET label='چت بات سایت', note='ارتباط › سایت › چت بات' WHERE perm_key='siteChat';
UPDATE app_permissions SET label='پاسخ به چت بات' WHERE perm_key='siteChat.reply';
UPDATE app_permissions SET label='تبدیل چت بات به فرصت' WHERE perm_key='siteChat.lead';
UPDATE app_permissions SET label='حذف چت بات' WHERE perm_key='siteChat.delete';
UPDATE app_permissions SET label='عملکرد چت بات' WHERE perm_key='repSite.chat';
