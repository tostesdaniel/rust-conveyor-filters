"use client";

import { BookmarkPlusIcon, GlobeIcon } from "lucide-react";

import { useGetBookmarkedFilters } from "@/hooks/use-get-bookmarked-filters";
import { BookmarkedFilterCard } from "@/components/features/my-filters/components/bookmarked-filter-card";
import { FilterCardSkeleton } from "@/components/features/my-filters/components/filter-card-skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { LoadError } from "@/components/shared/load-error";

export function SavedFilters() {
  const {
    data: bookmarkedFilters,
    isError,
    refetch,
  } = useGetBookmarkedFilters();

  if (!bookmarkedFilters) {
    return isError ? (
      <LoadError title="Couldn't load your saved filters" onRetry={refetch} />
    ) : (
      <ul className='mt-6 grid grid-cols-1 gap-5 min-[680px]:grid-cols-2 sm:gap-6 lg:grid-cols-3'>
        {[...Array(6)].map((_, i) => (
          <FilterCardSkeleton key={i} />
        ))}
      </ul>
    );
  }

  if (!bookmarkedFilters.length) {
    return (
      <EmptyState
        Icon={BookmarkPlusIcon}
        title='No bookmarked filters'
        description='You have not bookmarked any filters yet.'
        label='Browse Filters'
        ButtonIcon={GlobeIcon}
        redirectUrl='/filters'
      />
    );
  }

  return (
    <ul className='mt-6 grid grid-cols-1 gap-5 min-[680px]:grid-cols-2 sm:gap-6 lg:grid-cols-3'>
      {bookmarkedFilters.map(({ filter }) => (
        <BookmarkedFilterCard key={filter.id} filter={filter} />
      ))}
    </ul>
  );
}
