import { NextResponse } from "next/server";
import { isEscrowConfigured, serviceClient } from "@/lib/server/env";
import { requireUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


async function persist(req: Request, listingId: string, verified: boolean) {
  if (!verified || !listingId || !isEscrowConfigured()) return;
  const db = serviceClient();
  const { user, error } = await requireUser(req, db);
  if (error || !user) return;
  await db.from("listings").update({ ownership_verified: true })
    .eq("id", listingId).eq("seller_id", user.id);
}

export async function POST(req: Request) {
  let url: URL;
  let code: string;
  let listingId = "";
  try {
    const body = await req.json();
    url = new URL(String(body?.url || ""));
    code = String(body?.code || "").trim();
    listingId = String(body?.listingId || "").trim();
  } catch {
    return NextResponse.json({ error: "Enter a valid YouTube channel URL and code." }, { status: 400 });
  }
  if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(url.hostname) || !/^\d{5}$/.test(code)) {
    return NextResponse.json({ error: "Enter a valid YouTube channel URL and five-digit code." }, { status: 400 });
  }

  try {
    const key = process.env.YOUTUBE_API_KEY?.trim();
    if (key) {
      const parts = url.pathname.split("/").filter(Boolean);
      const id = parts[0] === "channel" ? parts[1] : "";
      const handle = parts[0]?.startsWith("@") ? parts[0] : parts[0] === "c" || parts[0] === "user" ? parts[1] : "";
      const api = new URL("https://www.googleapis.com/youtube/v3/channels");
      api.searchParams.set("part", "snippet");
      if (/^UC[-_A-Za-z0-9]+$/.test(id || "")) api.searchParams.set("id", id);
      else if (handle) api.searchParams.set("forHandle", handle);
      if (api.searchParams.has("id") || api.searchParams.has("forHandle")) {
        api.searchParams.set("key", key);
        const response = await fetch(api, { signal: AbortSignal.timeout(10000) });
        const data = await response.json().catch(() => null);
        const description = String(data?.items?.[0]?.snippet?.description || "");
        if (response.ok && data?.items?.length) {
          const verified = description.includes(code);
          await persist(req, listingId, verified);
          return NextResponse.json({ verified, message: verified ? "Code found in the public channel description." : "Code not found yet. Save it in the public channel description and try again." });
        }
      }
    }
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; ChaneelSwap/1.0)" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
    if (!response.ok) return NextResponse.json({ error: "Could not read the public YouTube channel. Try again later." }, { status: 502 });
    const html = await response.text();
    const description = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i)?.[1]
      || html.match(/<meta\s+content=["']([^"']*)["']\s+name=["']description["']/i)?.[1] || "";
    const decoded = description.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
    const verified = decoded.includes(code);
    await persist(req, listingId, verified);
    return NextResponse.json({ verified, message: verified ? "Code found in the public channel description." : "Code not found yet. Save it in the public channel description and try again." });
  } catch {
    return NextResponse.json({ error: "YouTube verification is temporarily unavailable. Try again later." }, { status: 502 });
  }
}
