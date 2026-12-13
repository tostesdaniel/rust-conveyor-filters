import type { PublicFilterListDTO } from "@/types/filter";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { BookmarkToggle } from "@/components/features/filters/filter-card/bookmark-toggle";
import { FilterAttribution } from "@/components/features/filters/filter-card/filter-attribution";
import { FilterCardDescription } from "@/components/features/filters/filter-card/filter-card-description";
import { FilterCardMeta } from "@/components/features/filters/filter-card/filter-card-meta";
import { FilterCardTags } from "@/components/features/filters/filter-card/filter-card-tags";
import { OutputContainerIcon } from "@/components/features/filters/filter-card/output-container-icon";
import { RemixButton } from "@/components/features/filters/filter-card/remix-button";
import { ShareButton } from "@/components/features/filters/filter-card/share-button";

export function FilterCardHeader({ filter }: { filter: PublicFilterListDTO }) {
  return (
    <CardHeader className='grid-cols-1 content-start'>
      <div className='flex flex-wrap justify-between gap-x-2 @md/card-header:flex-nowrap'>
        <div className='flex min-w-0 items-start gap-2'>
          {filter.outputContainer && (
            <div className='mt-1 shrink-0'>
              <OutputContainerIcon
                container={filter.outputContainer}
                size={28}
              />
            </div>
          )}
          <CardTitle className='min-w-0 text-2xl wrap-anywhere'>
            {filter.name}
          </CardTitle>
        </div>
        <div className='-mr-3 ml-auto flex items-center gap-1 self-start'>
          <ShareButton filterId={filter.id} />
          <RemixButton filterId={filter.id} iconOnly />
          <BookmarkToggle filterId={filter.id} />
        </div>
      </div>
      <FilterCardDescription filter={filter} />
      <FilterCardMeta filter={filter} />
      {filter.forkedFrom && (
        <FilterAttribution forkedFrom={filter.forkedFrom} />
      )}
      <FilterCardTags tags={filter.tags} />
    </CardHeader>
  );
}
