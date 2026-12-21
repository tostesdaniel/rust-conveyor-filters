import Link from "next/link";

import { cn } from "@/lib/utils";

const LINKS = [
  { name: "Privacy", href: "/privacy-policy" },
  { name: "Cookies", href: "/cookie-policy" },
  { name: "Terms", href: "/terms-of-service" },
];

/** For pages that have no footer. */
export function LegalLinks({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label='Legal'
      className={cn("flex gap-4 text-xs text-muted-foreground", className)}
    >
      {LINKS.map(({ name, href }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className='underline-offset-4 hover:text-foreground hover:underline'
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
