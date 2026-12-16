# Jimmy Archives
Surgery learning hub (public lecture page for students + admin content manager). Next.js on Vercel, using the same Supabase project as the Surgical Logbook.

1. Supabase > SQL Editor: run `supabase/ja-schema.sql` once (adds only ja_ tables and the `ja-slides` bucket).
2. Vercel > Environment Variables: copy the three values from the Logbook project (see `.env.example`).
3. Admin sign-in uses the Logbook admin account (/login).
