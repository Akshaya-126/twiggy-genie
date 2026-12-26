import Link from "next/link";

export function Logo({
  compact = false
}: {
  compact?: boolean;
}) {
  return (
    <Link
      href="/dashboard"
      className="brand"
      aria-label="Twiggy Genie home"
    >
      <span className="brand-mark">
        <span />
        <span />
      </span>
      {!compact && (
        <span className="brand-name">
          <strong>Twiggy</strong>
          <span>Genie</span>
        </span>
      )}
    </Link>
  );
}
