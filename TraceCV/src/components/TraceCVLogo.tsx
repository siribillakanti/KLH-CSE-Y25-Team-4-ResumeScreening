interface TraceCVLogoProps {
  compact?: boolean;
  className?: string;
}

export function TraceCVLogo({ compact = false, className = '' }: TraceCVLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#0F172A" />
        <path
          d="M9.5 8.5H18.5L22.5 12.5V23.5H9.5V8.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M12.5 13.5H17.5" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12.5 16.75H16" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="19.5" cy="19.75" r="4" fill="#1E40AF" />
        <path
          d="M17.85 19.75L19 20.9L21.25 18.65"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[17px] font-bold tracking-[-0.025em] text-[#0F172A] whitespace-nowrap">
            Trace<span className="text-[#1E40AF]">CV</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.01em] text-[#64748B] whitespace-nowrap">
            Resume Intelligence
          </span>
        </span>
      ) : null}
    </div>
  );
}
