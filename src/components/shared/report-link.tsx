import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

interface ReportLinkProps {
  /** What is being reported, e.g. "filter 42". */
  subject: string;
  className?: string;
}

export function ReportLink({ subject, className }: ReportLinkProps) {
  const params = `subject=${encodeURIComponent(`Report: ${subject}`)}&body=${encodeURIComponent(
    "What is wrong with it, and why?\n\n",
  )}`;

  return (
    <a
      href={`mailto:${siteConfig.contactEmail}?${params}`}
      className={cn(
        "text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline",
        className,
      )}
    >
      Report
    </a>
  );
}
