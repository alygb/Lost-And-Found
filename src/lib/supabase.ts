import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// A refresh token left in the browser from an old/expired session makes
// Supabase throw "Invalid Refresh Token". Clear it locally so the app
// simply treats the visitor as signed out.
if (typeof window !== "undefined") {
  supabase.auth.getSession().then(({ error }) => {
    if (error) supabase.auth.signOut({ scope: "local" });
  });
}
