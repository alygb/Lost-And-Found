"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Loader2, Printer, QrCode, Share2, X } from "lucide-react";

type PosterItem = {
  id: string;
  item_name: string;
  category?: string;
  location?: string;
  date_lost?: string;
  date_found?: string;
  image_urls?: string[] | null;
  image_url?: string | null;
};

type Props = { item: PosterItem; itemType: "lost" | "found" };

const W = 1200;
const H = 1700;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // needed so the canvas can still be exported
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Splits text into at most `maxLines` lines that fit `maxWidth`, adding "…" if cut. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

async function drawPoster(item: PosterItem, itemType: "lost" | "found", url: string) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const lost = itemType === "lost";
  const accent = lost ? "#e11d48" : "#059669";
  // Use the site's own font (next/font gives it a generated family name)
  const family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Header band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 220);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = font(800, 120);
  ctx.fillText(lost ? "LOST" : "FOUND", W / 2, 140);
  ctx.font = font(600, 36);
  ctx.fillText(lost ? "Have you seen this item?" : "Is this yours?", W / 2, 195);

  // Photo
  const photoY = 260;
  const photoH = 620;
  const photoX = 80;
  const photoW = W - 160;
  const src = item.image_urls?.[0] || item.image_url;
  const img = src ? await loadImage(src) : null;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 32);
  ctx.clip();
  if (img) {
    const scale = Math.max(photoW / img.width, photoH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = lost ? "#fff1f2" : "#ecfdf5";
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = accent;
    ctx.font = font(700, 48);
    ctx.fillText("No photo", W / 2, photoY + photoH / 2 + 16);
  }
  ctx.restore();

  // Title
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "left";
  ctx.font = font(800, 64);
  let y = photoY + photoH + 90;
  for (const line of wrap(ctx, item.item_name || "Item", W - 160, 2)) {
    ctx.fillText(line, 80, y);
    y += 74;
  }

  // Details
  ctx.font = font(500, 36);
  ctx.fillStyle = "#475569";
  const date = lost ? item.date_lost : item.date_found;
  const details = [
    item.category && `Category: ${item.category}`,
    item.location && `${lost ? "Lost near" : "Found near"}: ${item.location}`,
    date && `${lost ? "Date lost" : "Date found"}: ${date}`,
  ].filter(Boolean) as string[];
  y += 10;
  for (const d of details) {
    for (const line of wrap(ctx, d, W - 160, 1)) {
      ctx.fillText(line, 80, y);
      y += 54;
    }
  }

  // QR panel
  const panelY = H - 470;
  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.roundRect(80, panelY, W - 160, 380, 32);
  ctx.fill();

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, { width: 320, margin: 1, errorCorrectionLevel: "M" });
  ctx.drawImage(qrCanvas, 110, panelY + 30, 320, 320);

  ctx.fillStyle = "#0f172a";
  ctx.font = font(800, 50);
  ctx.fillText("Scan me", 480, panelY + 110);
  ctx.font = font(500, 34);
  ctx.fillStyle = "#475569";
  const help = lost
    ? "If you found this item, scan to see the details and contact the owner safely."
    : "If this is yours, scan to see the details and claim it safely.";
  let hy = panelY + 170;
  for (const line of wrap(ctx, help, W - 160 - 440, 4)) {
    ctx.fillText(line, 480, hy);
    hy += 46;
  }

  // Footer
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = font(700, 32);
  ctx.fillText("AJK Lost & Found", W / 2, H - 45);

  return canvas.toDataURL("image/png");
}

export default function ItemQrPoster({ item, itemType }: Props) {
  const [open, setOpen] = useState(false);
  const [poster, setPoster] = useState("");
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const itemUrl = () => `${window.location.origin}/item/${item.id}`;

  useEffect(() => {
    if (!open || poster) return;
    let cancelled = false;
    (async () => {
      const url = `${window.location.origin}/item/${item.id}`;
      try {
        const [p, q] = await Promise.all([
          drawPoster(item, itemType, url),
          QRCode.toDataURL(url, { width: 800, margin: 2 }),
        ]);
        if (!cancelled) {
          setPoster(p);
          setQr(q);
        }
      } catch {
        if (!cancelled) setError("Could not create the poster. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, poster, item, itemType]);

  const slug = (item.item_name || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const download = (dataUrl: string, name: string) => {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = name;
    a.click();
  };

  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>${itemType === "lost" ? "Lost" : "Found"} poster</title>
       <style>@page{size:A4;margin:0}body{margin:0;display:flex;justify-content:center}img{width:100%;max-width:210mm;height:auto}</style>
       </head><body><img src="${poster}" onload="window.focus();window.print();" /></body></html>`
    );
    w.document.close();
  };

  const share = async () => {
    const url = itemUrl();
    const text = `${itemType === "lost" ? "LOST" : "FOUND"}: ${item.item_name}${item.location ? ` near ${item.location}` : ""}. Please help!`;
    try {
      const blob = await (await fetch(poster)).blob();
      const file = new File([blob], `${slug}-poster.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: item.item_name, text: `${text} ${url}` });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: item.item_name, text, url });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // user closed the share sheet
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank");
  };

  const copy = async () => {
    await navigator.clipboard.writeText(itemUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const btn =
    "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-50";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`${btn} bg-slate-900 text-white hover:bg-slate-800`}
      >
        <QrCode className="h-4 w-4" /> QR code &amp; poster
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Share this {itemType === "lost" ? "lost" : "found"} item</h2>
                <p className="text-xs text-slate-500">Print it for notice boards or share it on WhatsApp</p>
              </div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {error ? (
                <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>
              ) : poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={poster} alt="Poster preview" className="mx-auto w-full max-w-xs rounded-xl border border-slate-200 shadow" />
              ) : (
                <div className="flex h-80 flex-col items-center justify-center gap-3 text-slate-400">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm">Creating your poster…</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4">
              <button disabled={!poster} onClick={() => download(poster, `${slug}-poster.png`)} className={`${btn} bg-brand text-white hover:bg-brand-dark`}>
                <Download className="h-4 w-4" /> Poster
              </button>
              <button disabled={!poster} onClick={print} className={`${btn} bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50`}>
                <Printer className="h-4 w-4" /> Print
              </button>
              <button disabled={!poster} onClick={share} className={`${btn} bg-emerald-500 text-white hover:bg-emerald-600`}>
                <Share2 className="h-4 w-4" /> Share
              </button>
              <button disabled={!qr} onClick={() => download(qr, `${slug}-qr.png`)} className={`${btn} bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50`}>
                <QrCode className="h-4 w-4" /> QR only
              </button>
              <button onClick={copy} className={`${btn} col-span-2 bg-slate-100 text-slate-700 hover:bg-slate-200`}>
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Link copied" : "Copy link"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
