-- Study abroad: the countries, universities and courses from the Study
-- Abroad Course & University Guide (Azerbaijan, Georgia, Kyrgyzstan,
-- Uzbekistan; compiled December 2026 from partner brochures and checked
-- against university and education-portal websites).
--
-- Paul (16 Dec 2026): "keep drafts hidden, show USD with rupees, hide agency
-- names". So:
--   * A university is OPEN only where the guide checked its official
--     website; the others are DRAFTS, hidden with all their courses, until
--     the team confirms them.
--   * A course the guide marks [confirm] is a DRAFT.
--   * Osh State University's non-medical degrees are drafts: they are taught
--     mostly in Russian or Kyrgyz.
--   * Every description is in our own words; no agency is named. Agency
--     processing fees are left out.
--   * Azerbaijan's medical courses are left out: the guide names no
--     university for them.
--   * Fees are in US dollars; students also see rupees at the rate set in HQ.
--
-- Nothing here overwrites what the team has already added or edited: every
-- row is skipped if it is already there. Safe to re-run.
--
-- Run AFTER docs/supabase-study-abroad-countries.sql. No deploy needed.

-- ---------------------------------------------------------------------------
-- 1. Countries
-- ---------------------------------------------------------------------------
insert into public.study_abroad_countries (code, name, tagline, intro, facts, eligibility, sort) values
('ge', 'Georgia',
 'Capital Tbilisi · popular for English-taught medicine',
 'Georgia, on the edge of Europe and Asia, is one of the most popular places for Indian students to study medicine in English. Tbilisi’s universities also teach business, IT, cyber security and architecture in English.',
 array['Tuition is usually ₹3.5–6 lakh a year',
       'Rooms cost about USD 350 a month, on a 12-month contract',
       'Flights from India cost about ₹25,000–30,000',
       'Your documents need an apostille (about ₹1,000 each)'],
 null, 10),
('uz', 'Uzbekistan',
 'Capital Tashkent · Silk Road heritage',
 'Uzbekistan’s state medical universities teach MBBS in English over six years, with hospital training in the final year. It is one of the lowest-cost places to study medicine abroad.',
 array['MBBS takes 6 years, taught in English',
       'The whole MBBS course costs about USD 18,000–25,000 in tuition and university charges',
       'Hostel about USD 400–600 a year; meals about USD 1,200–1,500 a year'],
 'At least 50% in Physics, Chemistry and Biology in Class 12, aged 17 by 31 December of the year you join, and NEET qualified.',
 20),
('kg', 'Kyrgyzstan',
 'Central Asia · English-taught MBBS',
 'A mountainous country in Central Asia. Indian students go mainly for MBBS taught in English, with tuition usually USD 3,000–5,000 a year.',
 array['Admission is on your Class 12 marks',
       'Living in the hostel is compulsory',
       'Medicine is taught in English; most other degrees are in Russian or Kyrgyz'],
 'Admission is on your Class 12 marks. To practise medicine in India afterwards, you need to qualify NEET.',
 30),
('az', 'Azerbaijan',
 'Capital Baku · about 5 hours by air from India, with direct flights',
 'Azerbaijan’s economy runs on oil and gas, IT and banking, with more than 100 international companies in Baku. Universities teach many degrees in English, with Erasmus+ exchanges and dual degrees with universities in Korea and China.',
 array['Bachelor’s degrees take 4 years (a few take 5)',
       'Master’s degrees take 2 years (a few take 1.5)',
       'Many degrees are taught in English',
       'Dual degrees with Inha University (Korea) and Beijing University of Chemical Technology (China)'],
 null, 40)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Universities
-- ---------------------------------------------------------------------------
insert into public.study_abroad_universities
  (slug, country_code, name, short_name, city, kind, founded, students, ranking, about, website, scholarships, fee_rows, fee_note, status, sort)
values
-- Azerbaijan
('baku-engineering-university', 'az', 'Baku Engineering University', 'BEU', 'Baku', 'public', 2016, '6,000+ students', 'QS World #701',
 'A public university focused on engineering, with more than 120 industry partners such as SOCAR, bp, Shell and Chevron, modern laboratories and a Technopark where students start companies.',
 'www.beu.edu.az', null,
 '[{"label":"Tuition, a year","usd":2500,"note":"USD 1,250 a semester"},
   {"label":"First year only, one-time charge","usd":1500,"note":null},
   {"label":"Hostel, a year","usd":600,"note":"meals extra"},
   {"label":"Visa extension and insurance, a year","usd":300,"note":null},
   {"label":"Master’s tuition, a year","usd":2300,"note":null}]'::jsonb,
 null, 'open', 10),

-- Georgia
('university-of-georgia', 'ge', 'The University of Georgia', 'UG', 'Tbilisi', 'private', 2004, null, null,
 'Georgia’s highest-ranked private university, with more than 80 programmes. It teaches IT, computer science, AI, engineering and business in English, and has a medical school.',
 'www.ug.edu.ge', null,
 '[{"label":"BBA, Computer Science or AI, a year","usd":4000,"note":null},
   {"label":"BBA in 3 years, a year","usd":4500,"note":null},
   {"label":"Cybersecurity Engineering, a year","usd":5000,"note":null},
   {"label":"Master’s in Cybersecurity or Financial Risk Management, a year","usd":5000,"note":null},
   {"label":"MBA and other master’s, a year","usd":4000,"note":null}]'::jsonb,
 null, 'open', 10),
('caucasus-university', 'ge', 'Caucasus University', 'CU', 'Tbilisi', 'private', 1998, '10,000 students', 'QS Europe #67 (Western Asia)',
 'A business-focused university with partners such as Grenoble, Rennes and New Jersey City University. Its English-taught architecture degree is validated by the Royal Institute of British Architects.',
 'www.cu.edu.ge', null,
 '[{"label":"BBA, a year","usd":5500,"note":null},
   {"label":"Architecture, a year","usd":5000,"note":null},
   {"label":"Joint BBA with Rennes School of Business, a year","usd":null,"note":"about EUR 10,000"}]'::jsonb,
 null, 'open', 20),
('caucasus-international-university', 'ge', 'Caucasus International University', 'CIU', 'Tbilisi', 'private', null, null, null,
 'A private university in Tbilisi known for teaching students from many countries, with modern methods of learning.',
 'ciu.edu.ge', 'Scholarships cover 25–100% of a semester’s fees, and brothers and sisters get 10% off.',
 '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'open', 30),
('david-tvildiani-medical-university', 'ge', 'David Tvildiani Medical University', 'DTMU', 'Tbilisi', 'private', null, null, null,
 'A private medical university in Tbilisi, among the best known in Georgia, teaching MBBS along US lines.',
 null, 'In the entrance test, rank 1 gets full tuition off, rank 2 half and rank 3 a quarter; 85% or more in Class 12 gets 25% off.',
 '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'draft', 40),
('tbilisi-medical-academy', 'ge', 'Tbilisi Medical Academy', 'TMA', 'Tbilisi', 'private', 1992, '4,500+ graduates', null,
 'One of Georgia’s first private medical schools, whose graduates work in hospitals and research institutions.',
 null, null, '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'draft', 50),
('new-vision-university', 'ge', 'New Vision University', 'NVU', 'Tbilisi', 'private', 2013, '5,000+ students and graduates from 90 countries', null,
 'A highly international university: a third of its teachers come from abroad. Its MBBS follows a European curriculum.',
 null, null, '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'draft', 60),
('georgian-national-university-seu', 'ge', 'Georgian National University SEU', 'SEU', 'Tbilisi', 'private', null, null, null,
 'A private university teaching medicine, nursing and business, with an emphasis on practical skills.',
 null, null, '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'draft', 70),
('batumi-state-university', 'ge', 'Batumi Shota Rustaveli State University', 'BSU', 'Batumi', 'public', 1923, '6,000 students', null,
 'A state university in Batumi, on the Black Sea coast, and the main university of the Adjara region.',
 null, null, '[]'::jsonb, 'Tuition is in the Georgian range of about ₹3.5–6 lakh a year; the team confirms the exact fees.', 'draft', 80),

-- Kyrgyzstan
('osh-state-university', 'kg', 'Osh State University', 'OshSU', 'Osh', 'public', 1939, 'About 40,000 students, 3,000+ from abroad', null,
 'A large public university teaching medicine, engineering, law, business and the arts. Its International Faculty of Medicine, opened in 2015, teaches MBBS in English.',
 'www.oshsu.kg', null,
 '[{"label":"Year 1","usd":8000,"note":"tuition 5,000 + development 1,365 + hostel 800 + meals 700 + insurance 135"},
   {"label":"Year 2","usd":5635,"note":null},
   {"label":"Year 3","usd":5635,"note":null},
   {"label":"Year 4","usd":5635,"note":null},
   {"label":"Year 5","usd":5635,"note":null},
   {"label":"Year 6","usd":1635,"note":"internship year"}]'::jsonb,
 'These are the MBBS fees, with hostel and meals.', 'open', 10),
('osh-international-medical-university', 'kg', 'Osh International Medical University', 'OIMU', 'Osh', null, null, null, null,
 'A medical university in Osh teaching MBBS in English. Interns are paid a monthly stipend during the 12-month internship.',
 null, null,
 '[{"label":"Year 1","usd":7000,"note":"tuition 4,000 + development 1,500 + hostel 500 + meals 1,000"},
   {"label":"Year 2","usd":5200,"note":null},
   {"label":"Year 3","usd":5200,"note":null},
   {"label":"Year 4","usd":5200,"note":null},
   {"label":"Year 5","usd":5200,"note":null},
   {"label":"Year 6","usd":1700,"note":"internship year"}]'::jsonb,
 'These are the MBBS fees, with hostel and meals.', 'draft', 20),

-- Uzbekistan
('tashkent-state-medical-university', 'uz', 'Tashkent State Medical University', 'TSMU', 'Tashkent', 'public', 1919, '5,300+ students from 30+ countries', null,
 'Uzbekistan’s leading state medical university, with its own university clinics. Its International Faculty teaches General Medicine, Pediatrics and Dentistry in English, and its programmes are WFME-accredited.',
 'en.tashmeduni.uz', null,
 '[{"label":"Year 1","usd":7300,"note":"tuition 3,500 + development 1,500 + one-time 2,300"},
   {"label":"Year 2","usd":3500,"note":null},
   {"label":"Year 3","usd":3500,"note":null},
   {"label":"Year 4","usd":3500,"note":null},
   {"label":"Year 5","usd":3500,"note":null},
   {"label":"Year 6","usd":3500,"note":null}]'::jsonb,
 'Hostel about USD 600 a year and meals about USD 1,200–1,500 a year, on top.', 'open', 10),
('samarkand-state-medical-university', 'uz', 'Samarkand State Medical University', 'SamSMU', 'Samarkand', 'public', 1930, '10,000+ students', null,
 'One of the oldest medical universities in Central Asia, with virtual-reality simulation centres and digital lecture halls.',
 null, null,
 '[{"label":"Year 1","usd":5700,"note":"tuition 3,850 + development 850 + one-time 1,000"},
   {"label":"Year 2","usd":3850,"note":null},
   {"label":"Year 3","usd":3850,"note":null},
   {"label":"Year 4","usd":3850,"note":null},
   {"label":"Year 5","usd":3850,"note":null},
   {"label":"Year 6","usd":3850,"note":null}]'::jsonb,
 'Hostel about USD 600 a year and Indian meals about USD 1,200 a year, on top.', 'draft', 20),
('bukhara-state-medical-institute', 'uz', 'Bukhara State Medical Institute', 'BSMI', 'Bukhara', 'public', 1990, '8,000+ students', null,
 'A government medical institute named after Abu Ali ibn Sina (Avicenna), with a new campus and a 200-bed teaching clinic opened in 2023.',
 null, null,
 '[{"label":"Year 1","usd":6250,"note":"tuition 3,200 + activity 400 + one-time 2,650"},
   {"label":"Year 2","usd":3600,"note":null},
   {"label":"Year 3","usd":3600,"note":null},
   {"label":"Year 4","usd":3600,"note":null},
   {"label":"Year 5","usd":3600,"note":null},
   {"label":"Year 6","usd":3600,"note":null}]'::jsonb,
 'Hostel (USD 400) and meals (USD 1,500) are compulsory in year 1, on top.', 'draft', 30),
('asia-international-university', 'uz', 'Asia International University', 'AIU', 'Bukhara', 'private', 2022, null, null,
 'A young private university in Bukhara with three hospitals of its own, and Indian and Nepali teachers who mentor students. The lowest-cost of the four.',
 null, null,
 '[{"label":"Year 1","usd":5250,"note":"tuition 2,600 + development 1,000 + one-time 1,650"},
   {"label":"Year 2","usd":2600,"note":null},
   {"label":"Year 3","usd":2600,"note":null},
   {"label":"Year 4","usd":2600,"note":null},
   {"label":"Year 5","usd":2600,"note":null},
   {"label":"Year 6","usd":2600,"note":null}]'::jsonb,
 'Hostel about USD 600 a year and meals about USD 1,200–1,500 a year, on top.', 'draft', 40)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Courses
-- ---------------------------------------------------------------------------
-- One row each: web address, university, name, category, degree, duration,
-- what it covers, what comes after, tuition a year and the whole course in
-- dollars, a fee note, status, ribbon, language.
insert into public.study_abroad_programmes
  (slug, title, country, country_code, university, university_id, category, degree, duration, summary, next_level,
   fee_usd_year, fee_usd_total, fees, status, badge, language, theme)
select v.slug, v.title, c.name, u.country_code, u.name || coalesce(', ' || u.city, ''), u.id, v.category, v.degree, v.duration,
       v.summary, v.next_level, v.fee_year::numeric, v.fee_total::numeric, v.fees, v.status, v.badge,
       coalesce(v.language, 'English'),
       case u.country_code when 'ge' then 'pink' when 'uz' then 'amber' when 'kg' then 'teal' when 'az' then 'blue' else 'violet' end
  from (values
  -- Baku Engineering University
  ('beu-computer-science', 'baku-engineering-university', 'Computer Science', 'computing', 'bachelor', '4 years',
   'Programming, algorithms, data structures, software development and the foundations of AI.', 'Master’s in Computer Science or IT, 2 years', 2500, null, null, 'open', null, null),
  ('beu-computer-engineering', 'baku-engineering-university', 'Computer Engineering', 'computing', 'bachelor', '4 years',
   'Computer hardware, embedded systems, networks and software together. A 2+2 dual degree with Beijing University of Chemical Technology is possible.', null, 2500, null, null, 'open', null, null),
  ('beu-information-technology', 'baku-engineering-university', 'Information Technology', 'computing', 'bachelor', '4 years',
   'IT systems, databases, networking, the web and project management. A 3+1 dual degree with Inha University (Korea) is possible.', 'Master of IT, 2 years', 2500, null, null, 'open', null, null),
  ('beu-cyber-security', 'baku-engineering-university', 'Cyber Security', 'computing', 'bachelor', '4 years',
   'Defending networks and systems, cryptography, ethical hacking and security management.', null, 2500, null, null, 'open', null, null),
  ('beu-mechanical-engineering', 'baku-engineering-university', 'Mechanical Engineering', 'engineering', 'bachelor', '4 years',
   'Machine design, thermodynamics, manufacturing and robotics. A 2+2 dual degree with Beijing University of Chemical Technology is possible.', 'Master of Mechanical Engineering, 2 years', 2500, null, null, 'open', null, null),
  ('beu-electrical-electronics-engineering', 'baku-engineering-university', 'Electrical & Electronics Engineering', 'engineering', 'bachelor', '4 years',
   'Circuits, power systems, electronics and control. A 3+1 dual degree with Inha University (Korea) is possible.', null, 2500, null, null, 'open', null, null),
  ('beu-chemical-engineering', 'baku-engineering-university', 'Chemical Engineering', 'engineering', 'bachelor', '4 years',
   'Chemical process design, petrochemicals and materials. A 2+2 dual degree with Beijing University of Chemical Technology is possible.', null, 2500, null, null, 'open', null, null),
  ('beu-environmental-engineering', 'baku-engineering-university', 'Environmental Engineering', 'engineering', 'bachelor', '4 years',
   'Pollution control, water and waste treatment, and sustainability.', 'Master’s, 2 years', 2500, null, null, 'open', null, null),
  ('beu-industrial-engineering', 'baku-engineering-university', 'Industrial Engineering', 'engineering', 'bachelor', '4 years',
   'Making production systems, quality and operations work better.', 'Master’s, 2 years', 2500, null, null, 'open', null, null),
  ('beu-process-automation-engineering', 'baku-engineering-university', 'Process Automation Engineering', 'engineering', 'bachelor', '4 years',
   'Sensors, PLC and SCADA, and controlling industrial plants in oil, gas and energy.', 'Master’s, 2 years', 2500, null, null, 'open', null, null),
  ('beu-logistics-transport', 'baku-engineering-university', 'Logistics & Transport Technology', 'engineering', 'bachelor', '4 years',
   'Supply chains, transport systems, warehousing and logistics technology.', 'Master’s, 2 years', 2500, null, null, 'open', null, null),
  ('beu-architecture', 'baku-engineering-university', 'Architecture', 'architecture', 'bachelor', '4–5 years',
   'Architectural design, building technology and urban planning.', 'Master’s, 2 years', 2500, null, null, 'open', null, null),
  ('beu-business-administration', 'baku-engineering-university', 'Business Administration', 'business', 'bachelor', '4 years',
   'Management, marketing and how organisations are run.', 'Master’s or MBA', 2500, null, null, 'open', null, null),
  ('beu-finance', 'baku-engineering-university', 'Finance', 'business', 'bachelor', '4 years',
   'Corporate finance, accounting and financial markets.', 'Master’s or MBA', 2500, null, null, 'open', null, null),
  ('beu-economics', 'baku-engineering-university', 'Economics', 'business', 'bachelor', '4 years',
   'Economic analysis, policy and data.', 'Master’s or MBA', 2500, null, null, 'open', null, null),
  ('beu-design', 'baku-engineering-university', 'Design (Fashion, Interior, Industrial, Graphic)', 'design', 'bachelor', '4 years',
   'To confirm with the university: listed in brochures but not on its official pages.', null, null, null, null, 'draft', null, null),
  ('beu-oil-gas-mechatronics-biotech', 'baku-engineering-university', 'Oil & Gas, Materials, Mechatronics & Robotics, Biotechnology', 'engineering', 'bachelor', '4 years',
   'To confirm which university teaches these and on what terms.', null, null, null, null, 'draft', null, null),

  -- The University of Georgia
  ('ug-computer-science', 'university-of-georgia', 'Computer Science', 'computing', 'bachelor', '4 years',
   'Core computer science, programming and software development.', 'MA in Information Technologies', 4000, null, null, 'open', null, null),
  ('ug-information-technology', 'university-of-georgia', 'Information Technology', 'computing', 'bachelor', '4 years',
   'Programming, software, IT project management, with grounding in AI and cyber security. You graduate as a Bachelor of Informatics.', 'MA in Information Technologies', null, null, null, 'open', null, null),
  ('ug-artificial-intelligence', 'university-of-georgia', 'Artificial Intelligence', 'computing', 'bachelor', '3 years',
   'Machine learning, data and AI systems. Newly accredited and open for admission.', 'A master’s in Georgia or abroad', 4000, null, null, 'open', 'New', null),
  ('ug-cybersecurity-engineering', 'university-of-georgia', 'Cybersecurity Engineering', 'computing', 'bachelor', '3 years',
   'Engineering secure networks and systems. Newly accredited and open for admission.', 'Master’s in Cybersecurity, 2 years', 5000, null, null, 'open', 'New', null),
  ('ug-electrical-computer-engineering', 'university-of-georgia', 'Electrical & Computer Engineering', 'engineering', 'bachelor', '4 years',
   'Electronics, computer engineering and communication.', 'Master’s in engineering or IT', null, null, null, 'open', null, null),
  ('ug-bba', 'university-of-georgia', 'BBA (Business Administration)', 'business', 'bachelor', '4 years, or 3 on the fast track',
   'Management, marketing and finance. The 3-year fast track costs USD 4,500 a year.', 'MBA, 2 years', 4000, null, null, 'open', null, null),
  ('ug-cybersecurity-masters', 'university-of-georgia', 'Cybersecurity (Master’s)', 'computing', 'master', '2 years',
   'Advanced cyber defence, security management and risk. Newly accredited and open for admission.', null, 5000, null, null, 'open', 'New', null),
  ('ug-financial-risk-management', 'university-of-georgia', 'Financial Risk Management (Master’s)', 'business', 'master', '2 years',
   'Risk modelling, financial markets and risk control. Newly accredited and open for admission.', null, 5000, null, null, 'open', 'New', null),
  ('ug-mba', 'university-of-georgia', 'MBA', 'business', 'master', '2 years',
   'The Master of Business Administration.', null, 4000, null, null, 'open', null, null),
  ('ug-international-business-law', 'university-of-georgia', 'International Business Law (Master’s)', 'business', 'master', '2 years',
   'The law behind international trade and business.', null, 4000, null, null, 'open', null, null),
  ('ug-ma-information-technologies', 'university-of-georgia', 'MA in Information Technologies', 'computing', 'master', '2 years',
   'A master’s for graduates in computer science, IT or a related subject.', null, 4000, null, null, 'open', null, null),
  ('ug-ma-security-studies', 'university-of-georgia', 'MA in Security Studies', 'other', 'master', '2 years',
   'International and national security.', null, 4000, null, null, 'open', null, null),
  ('ug-mbbs', 'university-of-georgia', 'MBBS (MD)', 'medicine', 'integrated', '6 years',
   'An integrated medical degree with clinical training. To confirm with the university.', 'Residency', null, null, null, 'draft', null, null),
  ('ug-bds', 'university-of-georgia', 'BDS (Dentistry)', 'dentistry', 'integrated', 'To confirm',
   'Dental surgery. The length (4 or 5 years) is to confirm.', null, null, null, null, 'draft', null, null),
  ('ug-nursing', 'university-of-georgia', 'Nursing', 'nursing', 'bachelor', '4 years',
   'Clinical nursing. To confirm with the university.', null, null, null, null, 'draft', null, null),

  -- Caucasus University
  ('cu-bba', 'caucasus-university', 'BBA (Business Administration)', 'business', 'bachelor', '3 years',
   'Management, international finance and trade, marketing, entrepreneurship and logistics.', 'MBA, 2 years; or the Executive Dual MBA with Grenoble', 5500, null, null, 'open', null, null),
  ('cu-architecture', 'caucasus-university', 'Architecture', 'architecture', 'bachelor', '4 years (240 ECTS)',
   'An English-taught degree validated by the Royal Institute of British Architects (RIBA).', null, 5000, null, null, 'open', null, null),
  ('cu-joint-bba-rennes', 'caucasus-university', 'Joint BBA with Rennes School of Business', 'business', 'bachelor', '3 years',
   'A business degree taught jointly with Rennes School of Business in France.', 'A master’s in Georgia or abroad', null, null, 'About EUR 10,000 a year', 'open', null, null),
  ('cu-joint-cyber-security-njcu', 'caucasus-university', 'Cyber Security, with New Jersey City University', 'computing', 'bachelor', '3 years',
   'A cyber security degree taught jointly with New Jersey City University in the US.', 'A master’s in Georgia or abroad', null, null, null, 'open', null, null),
  ('cu-it-management', 'caucasus-university', 'IT Management (Master’s)', 'computing', 'master', '2 years',
   'Managing technology, teams and IT projects.', null, null, null, null, 'open', null, null),
  ('cu-mba', 'caucasus-university', 'MBA', 'business', 'master', '2 years',
   'The Master of Business Administration, with an Executive Dual MBA option with Grenoble.', null, null, null, null, 'open', null, null),
  ('cu-mbbs', 'caucasus-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine at the Caucasus School of Medicine. To confirm with the university.', 'Residency', null, null, null, 'draft', null, null),

  -- Caucasus International University
  ('ciu-mbbs', 'caucasus-international-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine and surgery, taught in English, with clinical training.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),
  ('ciu-bds', 'caucasus-international-university', 'BDS (Dentistry)', 'dentistry', 'integrated', '5 years',
   'Dental surgery. To confirm with the university.', null, null, null, null, 'draft', null, null),

  -- David Tvildiani Medical University (draft university)
  ('dtmu-mbbs', 'david-tvildiani-medical-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'Clinical medicine along US lines, with hospital training.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),
  ('dtmu-nursing', 'david-tvildiani-medical-university', 'Nursing', 'nursing', 'bachelor', '4 years',
   'Clinical nursing and patient care.', null, null, null, null, 'open', null, null),

  -- Tbilisi Medical Academy (draft university)
  ('tma-mbbs', 'tbilisi-medical-academy', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine and surgery.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),

  -- New Vision University (draft university)
  ('nvu-mbbs', 'new-vision-university', 'MBBS (European MD)', 'medicine', 'integrated', '6 years',
   'Medicine taught along a European curriculum.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),
  ('nvu-mba', 'new-vision-university', 'MBA', 'business', 'master', '2 years',
   'The Master of Business Administration.', null, null, null, null, 'open', null, null),
  ('nvu-bba', 'new-vision-university', 'BBA (Business Administration)', 'business', 'bachelor', '4 years',
   'Business administration. To confirm with the university.', 'MBA, 2 years', null, null, null, 'draft', null, null),

  -- Georgian National University SEU (draft university)
  ('seu-mbbs', 'georgian-national-university-seu', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),
  ('seu-nursing', 'georgian-national-university-seu', 'Nursing', 'nursing', 'bachelor', '4 years',
   'Clinical nursing.', null, null, null, null, 'open', null, null),
  ('seu-mba', 'georgian-national-university-seu', 'MBA', 'business', 'master', '2 years',
   'The Master of Business Administration.', null, null, null, null, 'open', null, null),
  ('seu-bba', 'georgian-national-university-seu', 'BBA (Business Administration)', 'business', 'bachelor', '4 years',
   'Business administration. To confirm with the university.', 'MBA, 2 years', null, null, null, 'draft', null, null),

  -- Batumi State University (draft university)
  ('bsu-mbbs', 'batumi-state-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine.', 'Residency', null, null, 'In the Georgian range of about ₹3.5–6 lakh a year', 'open', null, null),

  -- Osh State University
  ('oshsu-mbbs', 'osh-state-university', 'MBBS (General Medicine)', 'medicine', 'integrated', '6 years (5 of study + 1 of internship)',
   'An English-taught medical degree with clinical rotations.', 'Residency, or a Master’s in Public Health', 5000, 32175, 'The whole-course figure includes hostel and meals.', 'open', null, null),
  ('oshsu-software-engineering', 'osh-state-university', 'Software Engineering', 'computing', 'bachelor', '4 years',
   'Web, mobile and control software. Mostly taught in Russian or Kyrgyz: to confirm whether it is offered in English.', 'Master’s, 2 years', null, null, null, 'draft', null, 'Russian or Kyrgyz (English to confirm)'),
  ('oshsu-business-management', 'osh-state-university', 'Business Management', 'business', 'bachelor', '4 years',
   'Business and management. Mostly taught in Russian or Kyrgyz: to confirm whether it is offered in English.', 'Master’s, 2 years', null, null, null, 'draft', null, 'Russian or Kyrgyz (English to confirm)'),

  -- Osh International Medical University (draft university)
  ('oimu-mbbs', 'osh-international-medical-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'A medical degree with hospital training, taught in English.', 'Residency', 4000, 29500, 'The whole-course figure includes hostel and meals.', 'open', null, null),

  -- Tashkent State Medical University
  ('tsmu-general-medicine', 'tashkent-state-medical-university', 'General Medicine (MBBS / MD)', 'medicine', 'integrated', '6 years (the 6th in hospital practice)',
   'Clinical medicine in English, preparing you for USMLE, PLAB and NExT.', 'A 3-year clinical master’s or residency (54 master’s and 52 residency specialities)', 3500, 24800, 'Hostel and meals are extra.', 'open', null, null),
  ('tsmu-pediatrics', 'tashkent-state-medical-university', 'Pediatrics', 'medicine', 'integrated', '6 years',
   'Medicine focused on children’s health, in the International Faculty. To confirm with the university.', 'Master’s or residency', null, null, null, 'draft', null, null),
  ('tsmu-dentistry', 'tashkent-state-medical-university', 'Dentistry', 'dentistry', 'integrated', 'About 5 years',
   'Dentistry in the International Faculty. To confirm with the university.', 'Master’s or residency', null, null, null, 'draft', null, null),

  -- Samarkand, Bukhara and Asia International (draft universities)
  ('samsmu-mbbs', 'samarkand-state-medical-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'English-taught medicine with early clinical experience.', 'Master’s or residency', 3850, 24950, 'Hostel and meals are extra.', 'open', null, null),
  ('bsmi-mbbs', 'bukhara-state-medical-institute', 'MBBS', 'medicine', 'integrated', '6 years',
   'Medicine taught in English.', 'Master’s or residency', 3600, 24250, 'Hostel and meals are extra (compulsory in year 1).', 'open', null, null),
  ('aiu-mbbs', 'asia-international-university', 'MBBS', 'medicine', 'integrated', '6 years',
   'English-taught MBBS, with teaching aimed at India’s NMC rules and the NExT exam.', 'Master’s or residency', 2600, 18250, 'Hostel and meals are extra.', 'open', null, null)
  ) as v(slug, uni, title, category, degree, duration, summary, next_level, fee_year, fee_total, fees, status, badge, language)
  join public.study_abroad_universities u on u.slug = v.uni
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
