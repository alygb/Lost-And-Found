"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

/**
 * Google sends the user back here. Supabase reads the sign-in from the URL;
 * we then go to the dashboard, or show the real error instead of failing silently.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.hash.slice(1) + "&" + window.location.search.slice(1));
      const urlError = params.get("error_description") || params.get("error");
      if (urlError) {
        setError(urlError.replace(/\+/g, " "));
        return;
      }
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session) {
        setError(error?.message || "Google sign-in did not complete. Please try again.");
        return;
      }
      router.replace("/dashboard");
    })();
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      {error ? (
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow">
          <XCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Sign-in failed</h1>
          <p className="mt-1 break-words text-sm text-slate-500">{error}</p>
          <Link href="/login" className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white">
            Back to login
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm">Signing you in…</p>
        </div>
      )}
    </div>
  );
}
