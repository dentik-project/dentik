-- @allow-update
-- Opportunities whose happy call was already done but are still shown in the «فروش» stage move to «هپی‌کال».
UPDATE mk_leads SET stage='happy' WHERE stage='sale' AND status='won'
  AND EXISTS (SELECT 1 FROM mk_interactions i WHERE i.lead_id=mk_leads.id AND i.kind='هپی کال' AND i.done=1);
