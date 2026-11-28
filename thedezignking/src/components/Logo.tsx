interface LogoProps {
  size?: number;
  className?: string;
}

/** Crown + base line, inside a solid red squircle. */
export default function Logo({ size = 48, className }: LogoProps) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Thedezignking logo">
      <rect width="48" height="48" rx="14" fill="#ff0000" />
      <path d="M11 31 9 16.5l8 5.8L24 11.5l7 10.8 8-5.8L37 31H11Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="9" cy="15.5" r="2.4" fill="#fff" />
      <circle cx="24" cy="10.5" r="2.4" fill="#fff" />
      <circle cx="39" cy="15.5" r="2.4" fill="#fff" />
      <rect x="12" y="35" width="24" height="4" rx="2" fill="#fff" />
    </svg>
  );
}
