"use client";

/**
 * Generated channel artwork (SVG) — attractive placeholder art per listing,
 * deterministic from the listing id so cards look consistent everywhere.
 */

const palettes: [string, string, string][] = [
  ["#1D4ED8", "#7C3AED", "#38BDF8"],
  ["#B91C1C", "#F97316", "#FACC15"],
  ["#065F46", "#10B981", "#A3E635"],
  ["#7C2D12", "#EA580C", "#FDBA74"],
  ["#831843", "#EC4899", "#F9A8D4"],
  ["#164E63", "#06B6D4", "#67E8F9"],
  ["#3B0764", "#9333EA", "#E879F9"],
  ["#713F12", "#EAB308", "#FDE68A"],
  ["#1E3A8A", "#3B82F6", "#93C5FD"],
  ["#500724", "#E11D48", "#FDA4AF"],
  ["#052E16", "#22C55E", "#86EFAC"],
  ["#111827", "#6366F1", "#A5B4FC"],
];

function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export default function ChannelArt({
  seed,
  title,
  className = "",
  imageUrl,
}: {
  seed: string;
  title: string;
  className?: string;
  /** Real artwork image (listing.artworkUrl). When set, it replaces the generated SVG art. */
  imageUrl?: string;
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={imageUrl} alt={`${title} artwork`} className={`${className} bg-app-surface2 object-contain`} loading="lazy" />
    );
  }
  const h = hash(seed + title);
  const [c1, c2] = palettes[h % palettes.length];
  const letter = (title.trim().charAt(0) || "?").toUpperCase();
  const gid = `art-${h.toString(36)}`;
  return (
    <svg viewBox="0 0 382 286" className={className} role="img" aria-label={`${title} artwork`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="382" height="286" fill={`url(#${gid})`} />
      <text x="191" y="143" textAnchor="middle" dominantBaseline="central" fontFamily="Inter, system-ui, sans-serif" fontWeight="800" fontSize="150" fill="#ffffff">{letter}</text>
    </svg>
  );
}
