import { createClient } from '@supabase/supabase-js'

// Server-only. Uses the secret service-role key, so it must never be imported into a client component.
export function adminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
