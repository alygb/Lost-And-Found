"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Loader2, QrCode, ShieldCheck, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

/**
 * Owner side of the handover: shows a one-time QR code (and the same code as text)
 * that the admin scans at the Admin Office to confirm the item is given to the right person.
 */
export default function HandoverQr({ matchId, itemName }: { matchId: string; itemName?: string }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || code) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_handover_code", { p_match_id: matchId });
      if (cancelled) return;
      if (error || !data) {
        setError(error?.message || "Could not create your handover code.");
        return;
      }
      const url = `${window.location.origin}/admin/handover?code=${data}`;
      setCode(data as string);
      setQr(await QRCode.toDataURL(url, { width: 600, margin: 2 }));
    })();
    return () => {
      cancelled = true;
    };
  }, [open, code, matchId]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700"
      >
        <QrCode className="h-4 w-4" /> Show handover QR
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white text-center shadow-2xl">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="px-6 pb-6 pt-7">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-3 text-lg font-bold text-slate-900">Your handover code</h2>
              <p className="mt-1 text-sm text-slate-500">
                Show this to the admin when you collect {itemName ? <strong>{itemName}</strong> : "your item"}.
              </p>

              {error ? (
                <p className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
              ) : qr ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qr} alt="Handover QR code" className="mx-auto mt-5 w-60 rounded-xl border border-slate-200" />
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Or tell the admin this code</p>
                  <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.25em] text-slate-900">{code}</p>
                </>
              ) : (
                <div className="flex h-72 items-center justify-center text-slate-400">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              )}

              <div className="mt-5 rounded-xl bg-amber-50 p-3 text-left text-xs text-amber-800">
                Bring your <strong>CNIC or another photo ID</strong>. Do not share this code with anyone else: it works only once.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
