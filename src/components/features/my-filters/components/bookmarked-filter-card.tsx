import { formatCount } from "@/utils/format";

import type { PublicFilterListDTO } from "@/types/filter";
import { ExportConveyorFilter } from "@/components/features/conveyor/export-conveyor-filter";
import ViewFilter from "@/components/features/filters/components/view-filter";
import { BookmarkToggle } from "@/components/features/filters/filter-card/bookmark-toggle";
import { OutputContainerIcon } from "@/components/features/filters/filter-card/output-container-icon";
import { ClampedFilterName } from "@/components/features/my-filters/components/clamped-filter-name";
import { ItemIcon } from "@/components/shared/item-icon";

interface BookmarkedFilterCardProps {
  filter: PublicFilterListDTO;
}

export function BookmarkedFilterCard({ filter }: BookmarkedFilterCardProps) {
  return (
    <li className='col-span-1 flex min-w-0 rounded-md shadow-xs'>
      <div className='flex w-16 shrink-0 items-center justify-center rounded-l-md border-2 border-foreground/70 bg-card p-1.5 text-sm font-medium text-card-foreground'>
        <ItemIcon
          imagePath={filter.imagePath}
          version={filter.imageVersion}
          size='medium'
          alt='Collection image'
          width='64'
          height='64'
          unoptimized
        />
      </div>
      <div className='flex flex-1 items-center justify-between overflow-hidden rounded-r-md border-2 border-l-0 border-card-foreground/70'>
        <div className='min-w-0 flex-1 overflow-hidden px-3 py-2 text-sm sm:px-4'>
          <ClampedFilterName
            name={filter.name}
            render={<p className='font-medium' />}
          />
          <div className='flex items-center gap-1.5'>
            <p className='text-muted-foreground'>
              {formatCount(filter.filterItems.length, "item", "items")}
            </p>
            <OutputContainerIcon container={filter.outputContainer} />
          </div>
        </div>
        <div className='shrink-0 space-x-2 pr-2'>
          <ViewFilter filter={filter} variant='icon' />
          <ExportConveyorFilter
            type='icon'
            source='bookmarks'
            filter={filter.filterItems}
          />
          <BookmarkToggle filterId={filter.id} initialBookmarked={true} />
        </div>
      </div>
    </li>
  );
}
