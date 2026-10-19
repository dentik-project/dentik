-- @allow-update
-- Opportunities created from the website's own consultation form (webhook / plugin) were labelled «سایت - وبهوک»; the label is now «سایت - فرم مشاوره».
-- Only the free-text source label of existing site opportunities changes (a suffix such as « (instagram)» is kept).
UPDATE mk_leads SET source_detail = REPLACE(source_detail, 'سایت - وبهوک', 'سایت - فرم مشاوره') WHERE source_detail LIKE 'سایت - وبهوک%';
