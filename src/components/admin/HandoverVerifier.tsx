"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, PackageCheck, Search, ShieldCheck, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Side = { id: string; item_name: string; category: string; location: string; image: string | null } | null;
type Person = { full_name: string | null; email: string | null } | null;
type Preview = {
  match_id: string;
  status: string;
  handed_over_at: string | null;
  match_score: number;
  lost_item: Side;
  found_item: Side;
  owner: Person;
  finder: Person;
};

function ItemCard({ label, item, tint }: { label: string; item: Side; tint: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl p-3 ${tint}`}>
      {item?.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="h-14 w-14 shrink-0 rounded-lg bg-white/70" />
      )}
      <div className="min-w-0">
        <p className="text-[10px] font-extrabold tracking-wide text-slate-500">{label}</p>
        <p className="truncate font-bold text-slate-900">{item?.item_name || "Deleted item"}</p>
        <p className="truncate text-xs capitalize text-slate-500">{item ? `${item.category} · ${item.location}` : ""}</p>
      </div>
    </div>
  );
}

export default function HandoverVerifier({ initialCode }: { initialCode: string }) {
  const [auth, setAuth] = useState<"checking" | "admin" | "denied">("checking");
  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checkedCode, setCheckedCode] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const lookup = useCallback(async (value: string) => {
    const c = value.trim().toUpperCase();
    if (!c) return;
    setLookingUp(true);
    setError("");
    setPreview(null);
    setDone(false);
    const { data, error } = await supabase.rpc("preview_handover", { p_code: c });
    setLookingUp(false);
    if (error) return setError(error.message);
    if (!data) return setError("No claim found for this code. Ask the owner to show the QR again.");
    setPreview(data as Preview);
    setCheckedCode(c);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return setAuth("denied");
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      const isAdmin = profile?.role === "admin";
      setAuth(isAdmin ? "admin" : "denied");
      // Code came from scanning the QR: look it up straight away
      if (isAdmin && initialCode) await lookup(initialCode);
    })();
  }, [initialCode, lookup]);

  const confirm = async () => {
    setConfirming(true);
    setError("");
    const { error } = await supabase.rpc("confirm_handover", { p_code: checkedCode });
    setConfirming(false);
    if (error) return setError(error.message);
    setDone(true);
  };

  if (auth === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (auth === "denied") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow">
          <ShieldCheck className="mx-auto h-10 w-10 text-slate-300" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Admins only</h1>
          <p className="mt-1 text-sm text-slate-500">
            This QR code is for the Admin Office. Log in with an admin account on this device, then scan the code again.
          </p>
          <Link href="/admin-login" className="mt-4 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white">
            Admin login
          </Link>
        </div>
      </div>
    );
  }

  const handedOver = preview?.handed_over_at;
  const notApproved = preview && preview.status !== "approved";

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Admin dashboard
      </Link>

      <div className="mt-4 rounded-2xl bg-white p-6 shadow">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
            <PackageCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Verify handover</h1>
            <p className="text-xs text-slate-500">Scan the owner&apos;s QR with your phone camera, or type their code</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(code);
          }}
          className="mt-5 flex gap-2"
        >
          <div className="relative flex-1">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder="e.g. K7MX2QPA"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 font-mono text-sm uppercase tracking-widest outline-none focus:border-transparent focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={lookingUp || !code.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Check
          </button>
        </form>

        {error && (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
        )}

        {preview && (
          <div className="mt-6 space-y-3">
            <ItemCard label="OWNER'S LOST ITEM" item={preview.lost_item} tint="bg-rose-50/70" />
            <ItemCard label="FOUND ITEM (IN OFFICE)" item={preview.found_item} tint="bg-emerald-50/70" />

            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Owner (check their ID)</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{preview.owner?.full_name || "Unknown"}</p>
              <p className="text-sm text-slate-500">{preview.owner?.email}</p>
              <p className="mt-3 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Finder</p>
              <p className="text-sm font-semibold text-slate-700">{preview.finder?.full_name || "Unknown"}</p>
            </div>

            {done ? (
              <div className="rounded-xl bg-emerald-50 p-5 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="mt-2 font-bold text-emerald-800">Handover confirmed</p>
                <p className="text-sm text-emerald-700">Both items are now marked as recovered and both users were notified.</p>
              </div>
            ) : handedOver ? (
              <p className="rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                Already handed over on {new Date(handedOver).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Do not give the item again.
              </p>
            ) : notApproved ? (
              <p className="rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">
                This claim is &ldquo;{preview.status}&rdquo;, not approved. Do not hand over the item.
              </p>
            ) : (
              <>
                <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  Make sure the name on their <strong>CNIC / photo ID</strong> matches the owner above before confirming.
                </p>
                <button
                  onClick={confirm}
                  disabled={confirming}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} ID checked: confirm handover
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
