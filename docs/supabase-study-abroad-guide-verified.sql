-- Study abroad: fees and websites checked on the universities' OWN websites
-- (16 Dec 2026), on top of docs/supabase-study-abroad-guide-data.sql.
--
-- Sources (official pages only, no agency sites):
--   The University of Georgia   ug.edu.ge/en/tuition-and-fees
--       MD in English USD 6,500 a year; Dentistry in English USD 6,000 a year.
--   Caucasus International U.   ciu.edu.ge/en/for-international-students/programs
--       Medicine 6 years USD 6,000; Dentistry 5 years USD 5,000; IT 4 years
--       USD 3,500; BBA USD 3,500; Master's in Global Policy USD 3,000.
--   Tbilisi Medical Academy     tma.edu.ge/en/international-student-tuition
--       MD in English USD 7,000 a year; registration USD 300 once; a USD 2,100
--       reservation paid before enrolment; insurance about USD 7-25 a month.
--   New Vision University       newvision.ge (Medical Doctor programme page)
--       MD, 6 years, 360 ECTS, in English, USD 7,000 a year.
--   Georgian National U. SEU    seu.edu.ge, Admission Guidelines (June 2025)
--       MD 6 years USD 5,900; Dentistry 5 years USD 4,900; Nursing 4 years
--       USD 3,500; BBA 3 years USD 3,500; IT and Data Science & AI 4 years
--       USD 3,900; MBA 2 years USD 27,700, USD 14,900 after the university's
--       scholarship (USD 7,450 a year).
--   Batumi State University     bsu.edu.ge/sub-34/page/1902 (Tuition Fees)
--       Medical Doctor in English USD 5,000 a year.
--
-- Official websites found, but they publish NO fees for international
-- students, so the guide's fees stay and these universities stay hidden:
--   David Tvildiani (dtmu.ge), Osh International (oimu.kg), Samarkand
--   (sammu.uz), Bukhara (bsmi.uz), Asia International (aiu.uz).
--
-- The guide-data rule was: a university is open once its official website
-- is checked. TMA, New Vision, SEU and Batumi are now checked, so section 3
-- opens them.
--
-- Nothing the team has edited in HQ is touched: every update skips a row
-- with updated_by set. Safe to re-run.
--
-- Run AFTER docs/supabase-study-abroad-guide-data.sql. No deploy needed.

-- ---------------------------------------------------------------------------
-- 1. Official websites
-- ---------------------------------------------------------------------------
update public.study_abroad_universities u
   set website = v.website, updated_at = now()
  from (values
    ('david-tvildiani-medical-university', 'dtmu.ge'),
    ('tbilisi-medical-academy', 'tma.edu.ge'),
    ('new-vision-university', 'newvision.ge'),
    ('georgian-national-university-seu', 'seu.edu.ge'),
    ('batumi-state-university', 'bsu.edu.ge'),
    ('osh-international-medical-university', 'oimu.kg'),
    ('samarkand-state-medical-university', 'sammu.uz'),
    ('bukhara-state-medical-institute', 'bsmi.uz'),
    ('asia-international-university', 'aiu.uz')
  ) as v(slug, website)
 where u.slug = v.slug and u.website is null and u.updated_by is null;

-- ---------------------------------------------------------------------------
-- 2. University fee tables, from the official pages
-- ---------------------------------------------------------------------------
-- Georgian universities that had only the "₹3.5–6 lakh" range.
update public.study_abroad_universities u
   set fee_rows = v.fee_rows::jsonb, fee_note = v.fee_note, updated_at = now()
  from (values
    ('caucasus-international-university',
     '[{"label":"Medicine (MD), a year","usd":6000,"note":"6 years, in English"},
       {"label":"Dentistry, a year","usd":5000,"note":"5 years, in English"},
       {"label":"Information Technology, a year","usd":3500,"note":"4 years, in English"},
       {"label":"BBA, a year","usd":3500,"note":"in English"},
       {"label":"Master’s in Global Policy and Security, a year","usd":3000,"note":"2 years, in English"}]',
     'Tuition from the university’s own fee page. Hostel, meals and insurance are extra.'),
    ('tbilisi-medical-academy',
     '[{"label":"Medicine (MD) in English, a year","usd":7000,"note":"6 years"},
       {"label":"Registration, once","usd":300,"note":"on enrolment"},
       {"label":"Reservation, before enrolment","usd":2100,"note":"paid before enrolment is confirmed"},
       {"label":"Health insurance","usd":null,"note":"about USD 7–25 a month"}]',
     'Tuition from the academy’s own fee page. Hostel and meals are extra.'),
    ('new-vision-university',
     '[{"label":"Medicine (MD) in English, a year","usd":7000,"note":"6 years, 360 ECTS"}]',
     'Medicine tuition from the university’s own programme page; the team confirms business fees.'),
    ('georgian-national-university-seu',
     '[{"label":"Medicine (MD), a year","usd":5900,"note":"6 years, in English"},
       {"label":"Dentistry (DMD), a year","usd":4900,"note":"5 years, in English"},
       {"label":"Nursing, a year","usd":3500,"note":"4 years, in English"},
       {"label":"BBA, a year","usd":3500,"note":"3 years, in English"},
       {"label":"IT or Data Science & AI, a year","usd":3900,"note":"4 years, in English"},
       {"label":"MBA, a year","usd":7450,"note":"after the university’s scholarship; full price USD 27,700 for 2 years"}]',
     'Tuition from the university’s admission guidelines (June 2025). Hostel, meals and insurance are extra.'),
    ('batumi-state-university',
     '[{"label":"Medical Doctor in English, a year","usd":5000,"note":"6 years"}]',
     'Tuition from the university’s own fee page. Hostel, meals and insurance are extra.')
  ) as v(slug, fee_rows, fee_note)
 where u.slug = v.slug and u.updated_by is null and u.fee_rows = '[]'::jsonb;

-- The University of Georgia: add the medical fees to its table.
update public.study_abroad_universities u
   set fee_rows = u.fee_rows || '[{"label":"Medicine (MD) in English, a year","usd":6500,"note":null},
                                 {"label":"Dentistry in English, a year","usd":6000,"note":null}]'::jsonb,
       updated_at = now()
 where u.slug = 'university-of-georgia' and u.updated_by is null
   and not u.fee_rows @> '[{"label":"Medicine (MD) in English, a year"}]'::jsonb;

-- ---------------------------------------------------------------------------
-- 3. Open the universities whose official websites are now checked
-- ---------------------------------------------------------------------------
update public.study_abroad_universities
   set status = 'open', updated_at = now()
 where slug in ('tbilisi-medical-academy', 'new-vision-university',
                'georgian-national-university-seu', 'batumi-state-university')
   and status = 'draft' and updated_by is null;

-- ---------------------------------------------------------------------------
-- 4. Course fees, from the same pages
-- ---------------------------------------------------------------------------
-- slug, tuition a year, whole course, duration, fee note, status
-- (status null = leave as it is).
update public.study_abroad_programmes p
   set fee_usd_year = v.fee_year::numeric,
       fee_usd_total = v.fee_total::numeric,
       duration = coalesce(v.duration, p.duration),
       summary = coalesce(v.summary, p.summary),
       fees = v.fees,
       status = coalesce(v.status, p.status),
       updated_at = now()
  from (values
    ('ug-mbbs', 6500, 39000, null, 'An integrated medical degree in English, with clinical training.', 'Hostel, meals and insurance are extra.', 'open'),
    ('ug-bds', 6000, null, null, null, 'The length of the course is to confirm.', null),
    ('ciu-mbbs', 6000, 36000, null, null, 'Hostel, meals and insurance are extra.', null),
    ('ciu-bds', 5000, 25000, '5 years', 'Dental surgery, taught in English.', 'Hostel, meals and insurance are extra.', 'open'),
    ('tma-mbbs', 7000, 42000, null, null, 'Plus USD 300 registration once. Hostel and meals are extra.', null),
    ('nvu-mbbs', 7000, 42000, '6 years (360 ECTS)', null, 'Hostel, meals and insurance are extra.', null),
    ('seu-mbbs', 5900, 35400, null, 'Medicine taught in English.', 'Hostel, meals and insurance are extra.', null),
    ('seu-nursing', 3500, 14000, null, 'Clinical nursing, taught in English.', 'Hostel, meals and insurance are extra.', null),
    ('seu-bba', 3500, 10500, '3 years', 'Business administration, taught in English.', 'Hostel, meals and insurance are extra.', 'open'),
    ('seu-mba', 7450, 14900, null, 'The Master of Business Administration, taught in English.', 'After the university’s scholarship; the full price is USD 27,700.', null),
    ('bsu-mbbs', 5000, 30000, null, 'Medicine taught in English.', 'Hostel, meals and insurance are extra.', null)
  ) as v(slug, fee_year, fee_total, duration, summary, fees, status)
 where p.slug = v.slug and p.updated_by is null;

-- David Tvildiani's own site lists only its MD and PhD programmes, no
-- nursing degree: keep that course hidden until the team confirms it.
update public.study_abroad_programmes
   set status = 'draft', summary = 'Not on the university’s own list of programmes: to confirm.', updated_at = now()
 where slug = 'dtmu-nursing' and status = 'open' and updated_by is null;

-- ---------------------------------------------------------------------------
-- 5. New courses from SEU's guidelines
-- ---------------------------------------------------------------------------
insert into public.study_abroad_programmes
  (slug, title, country, country_code, university, university_id, category, degree, duration, summary, next_level,
   fee_usd_year, fee_usd_total, fees, status, language, theme)
select v.slug, v.title, c.name, u.country_code, u.name || coalesce(', ' || u.city, ''), u.id, v.category, v.degree,
       v.duration, v.summary, v.next_level, v.fee_year::numeric, v.fee_total::numeric,
       'Hostel, meals and insurance are extra.', 'open', 'English', 'pink'
  from (values
    ('seu-dentistry', 'Dentistry (DMD)', 'dentistry', 'integrated', '5 years',
     'Doctor of Dental Medicine, taught in English.', 'Residency', 4900, 24500),
    ('seu-information-technology', 'Information Technology', 'computing', 'bachelor', '4 years',
     'Software, networks and IT systems, taught in English.', 'Master’s, 2 years', 3900, 15600),
    ('seu-data-science-ai', 'Data Science & Artificial Intelligence', 'computing', 'bachelor', '4 years',
     'Data analysis, machine learning and AI, taught in English.', 'Master’s in Data Science or AI, 2 years', 3900, 15600)
  ) as v(slug, title, category, degree, duration, summary, next_level, fee_year, fee_total)
  join public.study_abroad_universities u on u.slug = 'georgian-national-university-seu'
  join public.study_abroad_countries c on c.code = u.country_code
on conflict (slug) do nothing;

-- Check: what students will see in each country now, and what waits for the team.
select c.name as country,
       count(distinct u.id) filter (where u.status = 'open') as open_universities,
       count(distinct u.id) filter (where u.status = 'draft') as draft_universities,
       count(p.id) filter (where public.study_abroad_visible(p)) as courses_students_see,
       count(p.id) filter (where not public.study_abroad_visible(p)) as courses_waiting
  from public.study_abroad_countries c
  left join public.study_abroad_universities u on u.country_code = c.code
  left join public.study_abroad_programmes p on p.university_id = u.id
 where c.code in ('az', 'ge', 'kg', 'uz')
 group by c.name, c.sort
 order by c.sort;
