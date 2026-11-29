/** Small red label on a class banner, e.g. "Class 1". */
export default function ClassBadge({ label }: { label: string }) {
  return <span className="badge">{label}</span>;
}
