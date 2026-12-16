# Jimmy Archives
Surgery learning hub (public lecture page for students + admin content manager). Next.js on Vercel, using the same Supabase project as the Surgical Logbook.

1. Supabase > SQL Editor: run `supabase/ja-schema.sql` (adds only ja_ tables and the `ja-slides` bucket). It is safe to run again; **after updating the app, run it again to pick up Part 4** (lecture visibility Private / Public / chosen years, quiz time and points).
2. Vercel > Environment Variables: copy the three values from the Logbook project (see `.env.example`).
3. Admin sign-in uses the Logbook admin account (/login).

4. Student year for "chosen years" lectures is read from the Logbook `profiles` table (`year`, else `study_year`, `class_year`, `student_year`). If your column has another name, add it to `YEAR_FIELDS` in `lib/viewer.js`.
