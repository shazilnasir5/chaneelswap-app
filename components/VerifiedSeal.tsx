// Verified badge — scalloped seal with tick, matching the reference:
// blue seal (#2952FF) with white stroke/tick; inverted (white seal,
// #135DFB stroke) when active on a blue background.
export function VerifiedSeal({
  className = "h-3 w-3",
  active = false,
  strokeWidth = 2,
  label,
}: {
  className?: string;
  active?: boolean;
  strokeWidth?: number;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill={active ? "#FFFFFF" : "#2952FF"}
      stroke={active ? "#135DFB" : "#FFFFFF"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// "Verified" pill as on channel cards / channel detail (reference):
// dark translucent overlay, blue seal, light-blue semibold text.
export function VerifiedPill({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-[18px] shrink-0 items-center gap-0.5 whitespace-nowrap rounded-[5px] bg-[#1C2438]/90 py-0 pl-[3px] pr-[5px] text-[9.5px] font-semibold text-[#8FB2FF] ring-1 ring-white/10 backdrop-blur-[8px] sm:h-[22px] sm:gap-1 sm:rounded-md sm:pl-1 sm:pr-2 sm:text-[11px] ${className}`}
    >
      <VerifiedSeal className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.25} />
      Verified
    </span>
  );
}
