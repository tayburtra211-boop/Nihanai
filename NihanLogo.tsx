interface NihanLogoProps {
  size?: number;
  className?: string;
}

export function NihanLogo({ size = 32, className = '' }: NihanLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nihan-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#nihan-grad)" fillOpacity="0.18" />
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="9.25"
        stroke="url(#nihan-grad)"
        strokeOpacity="0.6"
        strokeWidth="1.5"
      />
      <path
        d="M11 24.5V11.5L25 24.5V11.5"
        stroke="#E9D5FF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.2" fill="#A78BFA" />
    </svg>
  );
}
