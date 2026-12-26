import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function firstMatch(html: string, patterns: RegExp[]): string {
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return match[1];
  }
  return "";
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)));
}

function cleanChannelName(value: string): string {
  return decodeHtml(value)
    .replace(/\s*-\s*YouTube\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url")?.trim();
  if (!raw) return NextResponse.json({ error: "Channel URL is required." }, { status: 400 });

  try {
    let channelUrl = raw;
    if (!/^https?:\/\//i.test(channelUrl)) channelUrl = `https://${channelUrl}`;

    // Resolve URLs with the official API first whenever a server-side key is configured.
    // The key is only sent from this route and never returned to the client.
    const youtubeApiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (youtubeApiKey) {
      const parsed = new URL(channelUrl);
      if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(parsed.hostname)) {
        return NextResponse.json({ error: "Enter a valid YouTube channel URL." }, { status: 400 });
      }
      const parts = parsed.pathname.split("/").filter(Boolean);
      const id = parts[0] === "channel" ? parts[1] : "";
      const handle = parts[0]?.startsWith("@") ? parts[0] : parts[0] === "c" || parts[0] === "user" ? parts[1] : "";
      const apiUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
      apiUrl.searchParams.set("part", "snippet,statistics,contentDetails");
      if (/^UC[-_A-Za-z0-9]+$/.test(id || "")) apiUrl.searchParams.set("id", id);
      else if (handle) apiUrl.searchParams.set("forHandle", handle.replace(/^@/, "@"));
      if (apiUrl.searchParams.has("id") || apiUrl.searchParams.has("forHandle")) {
        apiUrl.searchParams.set("key", youtubeApiKey);
        const apiRes = await fetch(apiUrl, { signal: AbortSignal.timeout(12000) });
        const apiData = await apiRes.json().catch(() => null);
        const item = apiData?.items?.[0];
        if (apiRes.ok && item) {
          const snippet = item.snippet || {};
          const uploadsId = item.contentDetails?.relatedPlaylists?.uploads;
          let lastUpload = "";
          if (uploadsId) {
            try {
              const latestUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
              latestUrl.searchParams.set("part", "snippet");
              latestUrl.searchParams.set("playlistId", uploadsId);
              latestUrl.searchParams.set("maxResults", "1");
              latestUrl.searchParams.set("key", youtubeApiKey);
              const latestRes = await fetch(latestUrl, { signal: AbortSignal.timeout(8000) });
              const latestData = await latestRes.json().catch(() => null);
              lastUpload = String(latestData?.items?.[0]?.snippet?.publishedAt || "");
            } catch {}
          }
          return NextResponse.json({
            channelId: item.id,
            channelName: cleanChannelName(String(snippet.title || "")),
            subscriberCount: String(item.statistics?.subscriberCount || "0"),
            avatarUrl: snippet.thumbnails?.high?.url || snippet.thumbnails?.default?.url || "",
            lastUpload,
            createdDate: snippet.publishedAt ? new Date(snippet.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "",
            uploadsPlaylistId: uploadsId || "",
            source: "youtube_api",
          });
        }
      }
    }

    const lookup = await fetch(channelUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ChaneelSwap/1.0)" },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    if (!lookup.ok) return NextResponse.json({ error: "YouTube channel could not be found." }, { status: 404 });

    const html = await lookup.text();
    let channelId = firstMatch(html, [
      /"channelId":"(UC[-_A-Za-z0-9]+)"/,
      /<meta property="og:url" content="https:\/\/www\.youtube\.com\/channel\/(UC[-_A-Za-z0-9]+)"/,
      /"externalId":"(UC[-_A-Za-z0-9]+)"/,
    ]);

    if (!channelId) {
      const canonical = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[-_A-Za-z0-9]+)"|<link rel="canonical" href="([^"]+)"/);
      const canonicalUrl = canonical?.[1] || canonical?.[2] || "";
      const fromCanonical = canonicalUrl.match(/\/channel\/(UC[-_A-Za-z0-9]+)/)?.[1];
      if (fromCanonical) channelId = fromCanonical;
    }

    if (!channelId) return NextResponse.json({ error: "This does not appear to be a YouTube channel URL." }, { status: 404 });

    let title = cleanChannelName(firstMatch(html, [
      /<meta property="og:title" content="([^"]+)"/,
      /<title>([^<]+)<\/title>/,
    ]));

    let avatarUrl = firstMatch(html, [
      /"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/,
      /<meta property="og:image" content="([^"]+)"/,
    ]).replace(/\\u0026/g, "&");

    let subscriberCount = firstMatch(html, [
      /"subscriberCountText":\{"[^}]*"simpleText":"([^"]+)"/,
      /"subscriberCountText":\{"[^}]*"label":"([^"]+)"/,
      /"approxSubscriberCount":"([^"]+)"/,
    ]);
    if (!subscriberCount) {
      const match = html.match(/([\d,.]+(?:[KMB])?) subscribers?/i);
      if (match?.[0]) subscriberCount = match[0];
    }

    let createdDate = "";
    let lastUpload = "";

    try {
      const rss = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ChaneelSwap/1.0)" },
        signal: AbortSignal.timeout(10000),
      });
      if (rss.ok) {
        const xml = await rss.text();
        const last = xml.match(/<published>([^<]+)<\/published>/)?.[1];
        if (last) lastUpload = last;
      }
    } catch {}

    const createdMatch = html.match(/"joinedDateText":\{"[^"]*":"([^"]+)"/)
      || html.match(/"joinedDateText":\{"runs":\[\{"text":"([^"]+)"/)
      || html.match(/Joined\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[^"<]{0,30}/i);
    if (createdMatch?.[1]) createdDate = createdMatch[1];

    if (!createdDate) {
      try {
        const aboutUrl = `https://www.youtube.com/channel/${channelId}/about`;
        const about = await fetch(aboutUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; ChaneelSwap/1.0)" },
          redirect: "follow",
          signal: AbortSignal.timeout(10000),
        });
        if (about.ok) {
          const aboutHtml = await about.text();
          const joined = aboutHtml.match(/(?:Joined|joined)[^A-Za-z0]*([A-Z][a-z]+\s+\d{1,2},?\s+\d{4}|[A-Z][a-z]+\s+\d{4})/)
            || aboutHtml.match(/"joinedDateText":\{"runs":\[\{"text":"([^"]+)"/)
            || aboutHtml.match(/"joinedDateText":\{"[^"]*":"([^"]+)"/);
          if (joined?.[1]) createdDate = joined[1];
        }
      } catch {}
    }

    let source = "public_page";
    if (youtubeApiKey) {
      try {
        const apiUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
        apiUrl.searchParams.set("part", "snippet,statistics,contentDetails");
        apiUrl.searchParams.set("id", channelId);
        apiUrl.searchParams.set("key", youtubeApiKey);
        const apiRes = await fetch(apiUrl, { signal: AbortSignal.timeout(15000) });
        const apiData = await apiRes.json().catch(() => null);
        if (apiRes.ok && apiData?.items?.[0]) {
          source = "youtube_api";
          const item = apiData.items[0];
          const snippet = item.snippet || {};
          const statistics = item.statistics || {};
          const uploadsId = item.contentDetails?.relatedPlaylists?.uploads;
          title = cleanChannelName(String(snippet.title || title));
          subscriberCount = String(statistics.subscriberCount || subscriberCount || "0");
          if (snippet.thumbnails?.high?.url) avatarUrl = String(snippet.thumbnails.high.url);
          else if (snippet.thumbnails?.default?.url) avatarUrl = String(snippet.thumbnails.default.url);
          if (snippet.publishedAt) {
            createdDate = new Date(String(snippet.publishedAt)).toLocaleDateString("en-US", {
              month: "short", day: "numeric", year: "numeric",
            });
          }

          if (uploadsId) {
            try {
              const latestUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
              latestUrl.searchParams.set("part", "snippet");
              latestUrl.searchParams.set("playlistId", uploadsId);
              latestUrl.searchParams.set("maxResults", "1");
              latestUrl.searchParams.set("key", youtubeApiKey);
              const latestRes = await fetch(latestUrl, { signal: AbortSignal.timeout(10000) });
              const latestData = await latestRes.json().catch(() => null);
              const published = latestData?.items?.[0]?.snippet?.publishedAt;
              if (latestRes.ok && published) lastUpload = String(published);
            } catch {}
          }
        }
      } catch {}
    }

    return NextResponse.json({
      channelId,
      channelName: title,
      subscriberCount: subscriberCount || "0",
      avatarUrl,
      lastUpload,
      createdDate,
      source,
    });
  } catch (error) {
    const timedOut = error instanceof Error && /timed out|timeout/i.test(error.message);
    return NextResponse.json(
      { error: timedOut ? "YouTube lookup timed out. Please try again." : "Could not read this YouTube channel." },
      { status: 502 }
    );
  }
}
