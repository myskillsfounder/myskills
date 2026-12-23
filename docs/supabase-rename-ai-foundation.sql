-- Rename the Agentic AI programme to AI Foundation (Paul, 23 Dec 2026).
--
-- Paste into the Supabase SQL editor (project lvhmtxpavcfsihxividn) and Run,
-- right after the deploy that renames it on the website. Only the title
-- changes: the slug stays agentic-ai, so links, enrolments, progress and quiz
-- results are untouched. Certificates already issued keep the name they were
-- earned under. Safe to run twice.
update public.programmes
   set title = 'AI Foundation', updated_at = now()
 where slug = 'agentic-ai' and title <> 'AI Foundation';

-- Check: one row, "agentic-ai | AI Foundation | published".
select slug, title, status from public.programmes where slug = 'agentic-ai';
