-- Phase 2c: the old marketing tables into the marketing model (mkt_channels / mkt_ads / channel_stats). Additive only:
-- the old tables (ads, channel_data) stay as they are; the funnel report keeps reading channel_data for monthly sales.
-- Channels: instagram -> اینستاگرام (id 1), website -> سایت (id 2). The single 'other' row has no channel and stays only in the old table.
-- Rule agreed with the owner: a channel-month the new model already has (a channel_stats row or any ad) is left exactly
-- as it is — so Shahrivar 1405 keeps the newer numbers and Farvardin 1405 Instagram stays at zero. Running twice adds nothing.
-- 1403–1404 hold identical numbers for Instagram and the website in every month; by the owner's choice they are
-- copied to both channels as they are (the same totals the old funnel showed).

-- 1) The one ad of the old ads table (Instagram, 1405/06/12, 11,500,000).
INSERT INTO mkt_ads (year, month, day, title, channel_id, type, cost, output, note)
SELECT a.year, a.month, a.day, a.type, 1, a.type, a.cost, a.output, CONCAT('انتقال از جدول قدیم تبلیغات #', a.id)
FROM ads a
WHERE a.channel = 'instagram'
  AND NOT EXISTS (SELECT 1 FROM mkt_ads m WHERE m.note = CONCAT('انتقال از جدول قدیم تبلیغات #', a.id));

-- Old rows with their channel id and Persian month name, minus the channel-months the new model already has.
CREATE TEMPORARY TABLE mh AS
SELECT d.id, c.ch, d.year, d.month AS mnum,
       ELT(d.month, 'فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند') AS mname,
       IF(d.month <= 6, 31, IF(d.month <= 11, 30, 29)) AS mlast,
       d.visitors, d.leads, d.ad_spend
FROM channel_data d
JOIN (SELECT 'instagram' AS k, 1 AS ch UNION ALL SELECT 'website', 2) c ON c.k = d.channel;

CREATE TEMPORARY TABLE mh_new AS
SELECT mh.* FROM mh
WHERE NOT EXISTS (SELECT 1 FROM channel_stats s WHERE s.channel_id = mh.ch AND s.year = mh.year AND s.month = mh.mname)
  AND NOT EXISTS (SELECT 1 FROM mkt_ads m WHERE m.channel_id = mh.ch AND m.year = mh.year AND m.month = mh.mname AND (m.note IS NULL OR m.note NOT LIKE 'انتقال از جدول قدیم آمار ماهانه #%'));

-- 2) Visitors and leads of those months.
INSERT INTO channel_stats (channel_id, year, month, visitors, leads)
SELECT ch, year, mname, visitors, leads FROM mh_new WHERE visitors <> 0 OR leads <> 0;

-- 3) Their ad spend, as one ad per channel-month covering the whole month (so cost per lead and ROAS of past years work).
INSERT INTO mkt_ads (year, month, day, year_to, month_to, day_to, title, channel_id, type, cost, output, note)
SELECT n.year, n.mname, '1', n.year, n.mname, CAST(n.mlast AS CHAR), 'هزینهٔ تبلیغات ماهانه (از جدول قدیم)', n.ch, 'سایر', n.ad_spend, 0,
       CONCAT('انتقال از جدول قدیم آمار ماهانه #', n.id)
FROM mh_new n
WHERE n.ad_spend > 0
  AND NOT EXISTS (SELECT 1 FROM mkt_ads m WHERE m.note = CONCAT('انتقال از جدول قدیم آمار ماهانه #', n.id));

-- (the two temporary tables disappear when the migration's connection closes)
