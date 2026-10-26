-- People who came in through the website chat / consultation form but have no «شیوهٔ آشنایی» get the site channel (existing people found by mobile were skipped before).
-- @allow-update
UPDATE customers c JOIN (SELECT DISTINCT customer_id FROM mk_leads WHERE source_detail LIKE 'سایت%' AND customer_id IS NOT NULL) l ON l.customer_id = c.id
  SET c.channel_id = (SELECT id FROM mkt_channels WHERE TRIM(name) = 'سایت' ORDER BY id LIMIT 1)
  WHERE (c.channel_id IS NULL OR c.channel_id = 0) AND EXISTS (SELECT 1 FROM mkt_channels WHERE TRIM(name) = 'سایت');
