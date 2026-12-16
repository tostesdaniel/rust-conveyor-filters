import Link from "next/link";
import { GitForkIcon } from "lucide-react";

import type { ForkAttributionDTO } from "@/types/filter";
import { CardDescription } from "@/components/ui/card";

export function FilterAttribution({
  forkedFrom,
}: {
  forkedFrom: ForkAttributionDTO;
}) {
  return (
    <CardDescription className='flex min-w-0 items-start gap-1.5'>
      <GitForkIcon
        aria-hidden='true'
        className='mt-[3px] size-3.5 shrink-0 text-muted-foreground/75'
      />
      <div className='flex min-w-0 flex-wrap gap-x-1'>
        <span className='max-w-full truncate' title={forkedFrom.name}>
          Remixed from{" "}
          <span className='font-semibold text-foreground/90'>
            {forkedFrom.name}
          </span>
        </span>
        {forkedFrom.author ? (
          <span className='max-w-full truncate' title={forkedFrom.author}>
            by{" "}
            {forkedFrom.creatorUsername ? (
              <Link
                href={`/users/${encodeURIComponent(forkedFrom.creatorUsername)}`}
                className='font-semibold hover:underline'
              >
                {forkedFrom.author}
              </Link>
            ) : (
              <span className='font-semibold'>{forkedFrom.author}</span>
            )}
          </span>
        ) : null}
      </div>
    </CardDescription>
  );
}
