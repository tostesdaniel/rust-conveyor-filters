import { formatNumber } from "@/utils/format";
import {
  differenceInMinutes,
  format,
  formatDistanceToNowStrict,
} from "date-fns";
import { ArrowBigUpDashIcon, ClockFadingIcon, GitForkIcon } from "lucide-react";

import type { PublicFilterListDTO } from "@/types/filter";
import { cn } from "@/lib/utils";
import { CardDescription, CardFooter } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ExportConveyorFilter } from "@/components/features/conveyor/export-conveyor-filter";
import ViewFilter from "@/components/features/filters/components/view-filter";

function formatUpdatedAt(updatedAt: PublicFilterListDTO["updatedAt"]) {
  if (differenceInMinutes(Date.now(), updatedAt) < 1) return "just now";
  return formatDistanceToNowStrict(updatedAt, { addSuffix: true });
}

export function FilterCardFooter({ filter }: { filter: PublicFilterListDTO }) {
  return (
    <CardFooter
      className={cn(
        "flex-col gap-3",
        "sm:flex-row sm:items-end sm:justify-between",
        "lg:flex-col",
        "xl:flex-row",
      )}
    >
      <div className='self-start'>
        <Tooltip>
          <TooltipTrigger
            render={
              <CardDescription className='flex items-center gap-1.5 leading-6' />
            }
          >
            <ClockFadingIcon
              aria-hidden='true'
              className='size-4 text-muted-foreground/75'
            />
            <span className='text-xs font-medium tracking-wide text-muted-foreground/75 uppercase'>
              Updated:
            </span>
            <span>{formatUpdatedAt(filter.updatedAt)}</span>
          </TooltipTrigger>
          <TooltipContent>{format(filter.updatedAt, "PPpp")}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <CardDescription className='flex items-center gap-1 leading-6' />
            }
          >
            <ArrowBigUpDashIcon
              aria-hidden='true'
              className='-ml-0.5 size-5 text-muted-foreground/75'
            />
            <span className='text-xs font-medium tracking-wide text-muted-foreground/75 uppercase'>
              Created:
            </span>
            <span>{format(filter.createdAt, "MMM d, yyyy")}</span>
          </TooltipTrigger>
          <TooltipContent>{format(filter.createdAt, "PPpp")}</TooltipContent>
        </Tooltip>

        {filter.remixCount > 0 && (
          <Tooltip>
            <TooltipTrigger
              render={
                <CardDescription className='flex items-center gap-1.5 leading-6' />
              }
            >
              <GitForkIcon
                aria-hidden='true'
                className='size-4 text-muted-foreground/75'
              />
              <span className='text-xs font-medium tracking-wide text-muted-foreground/75 uppercase'>
                Remixes:
              </span>
              <span className='tabular-nums'>
                {formatNumber(filter.remixCount)}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {filter.remixCount === 1
                ? "1 person remixed this filter"
                : `${formatNumber(filter.remixCount)} people remixed this filter`}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className='flex w-full justify-center gap-2 sm:w-auto lg:w-full xl:w-auto'>
        <ViewFilter filter={filter} log remixFilterId={filter.id} />
        <ExportConveyorFilter
          type='button'
          source='public_card'
          filter={filter.filterItems}
          filterId={filter.id}
          log
          className='flex-1 sm:flex-none lg:flex-1 xl:flex-none'
        />
      </div>
    </CardFooter>
  );
}
