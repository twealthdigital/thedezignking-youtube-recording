interface ThumbProps {
  src?: string;
  label: string;
  alt?: string;
}

/** Image if you gave one, otherwise a solid red tile with the class name. */
export default function Thumb({ src, label, alt = '' }: ThumbProps) {
  if (src) {
    return <img className="thumb thumb--img" src={src} alt={alt} loading="lazy" decoding="async" />;
  }
  return (
    <div className="thumb thumb--fallback" aria-hidden="true">
      <span>{label}</span>
    </div>
  );
}
