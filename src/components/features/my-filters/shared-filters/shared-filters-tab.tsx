"use client";

import { useGetSharedFilters } from "@/hooks/useGetSharedFilters";
import { SharedFiltersEmptyState } from "@/components/features/my-filters/shared-filters/empty-state";
import { SharedFilters } from "@/components/features/my-filters/shared-filters/shared-filters";
import { LoadError } from "@/components/shared/load-error";
import { FiltersTreeSkeleton } from "@/app/(site)/(app)/(stacked-layout)/my-filters/loading";

export function SharedFiltersTab() {
  const { data: sharedFilters, isError, refetch } = useGetSharedFilters();

  if (!sharedFilters) {
    return isError ? (
      <LoadError
        title="Couldn't load filters shared with you"
        onRetry={refetch}
      />
    ) : (
      <FiltersTreeSkeleton />
    );
  }

  if (!sharedFilters.length) {
    return <SharedFiltersEmptyState />;
  }

  return <SharedFilters />;
}
