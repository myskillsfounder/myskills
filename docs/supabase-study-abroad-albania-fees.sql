-- Study abroad: Albania's nursing fee in dollars and rupees, like every
-- other course (Paul, 16 Dec 2026: "no inr shown for albania, make it
-- similar to every other card or programme").
--
-- The university sets this fee in euros, and the course only had it as
-- text ("€2,400.00 per year"), so the page could not show rupees. This takes
-- the euro figure from that text, stores its dollar equivalent like every
-- other course (students then see "USD 2,580 (about ₹2.4 lakh) a year"),
-- and keeps the euro fee in the fee note.
--
-- Rate: €1 = USD 1.075 (mid-market, 16 Dec 2026). Change the 1.075 below to
-- re-price. Only fills a course that has no dollar fee yet. No deploy needed.

with eur as (
  select p.id,
         replace(substring(p.fees from '€\s*([0-9][0-9,]*)'), ',', '')::numeric as per_year,
         nullif(substring(p.duration from '([0-9]+)\s*year'), '')::int as years
    from public.study_abroad_programmes p
   where p.country_code = 'al' and p.fee_usd_year is null and p.fees ~ '€\s*[0-9]'
)
update public.study_abroad_programmes p
   set fee_usd_year = round(eur.per_year * 1.075, -1),
       fee_usd_total = case when eur.years is not null then round(eur.per_year * eur.years * 1.075, -1) end,
       fees = 'The university charges €' || to_char(eur.per_year, 'FM999,999') || ' a year'
              || case when eur.years is not null then ' (€' || to_char(eur.per_year * eur.years, 'FM999,999') || ' for the whole course)' else '' end
              || '; dollars at €1 = USD 1.075 (16 Dec 2026).',
       updated_at = now()
  from eur
 where p.id = eur.id and eur.per_year > 0;

-- Check: what students will see.
select slug, title, duration, fee_usd_year, fee_usd_total, fees
  from public.study_abroad_programmes
 where country_code = 'al';
