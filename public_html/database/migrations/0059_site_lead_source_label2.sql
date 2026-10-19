-- @allow-update
-- The source label of opportunities from the website's consultation form is just «سایت - فرم مشاوره» (no webhook / «(source)» suffix).
UPDATE mk_leads SET source_detail = 'سایت - فرم مشاوره' WHERE source_detail LIKE 'سایت - وبهوک%' OR source_detail LIKE 'سایت - فرم مشاوره (%';
