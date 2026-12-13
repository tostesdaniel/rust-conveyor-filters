"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { trackEvent } from "@/utils/rybbit";
import { useQueryStates } from "nuqs";
import { toast } from "sonner";

import type { PublicFilterListDTO } from "@/types/filter";
import { shareSearchParams } from "@/config/search-params";
import { useGetPublicFilter } from "@/hooks/use-get-public-filter";
import { SharedFilterDialog } from "@/components/features/filters/components/shared-filter-dialog";

interface SharedFilterInfo {
  filter: PublicFilterListDTO;
  sharedBy: string | null;
}

interface FilterShareContextType {
  openFilter: (filter: PublicFilterListDTO, sharedBy?: string | null) => void;
  closeFilter: () => void;
}

const FilterShareContext = createContext<FilterShareContextType | null>(null);

export function FilterShareProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sharedFilter, setSharedFilter] = useState<SharedFilterInfo | null>(
    null,
  );
  const [{ share: sharedFilterId, by: sharedBy }, setShareParams] =
    useQueryStates(shareSearchParams);

  const { data: filter, error } = useGetPublicFilter(
    sharedFilterId ?? undefined,
  );

  useEffect(() => {
    if (error) {
      toast.error(error.message);
    }
  }, [error]);

  useEffect(() => {
    if (filter) {
      setSharedFilter({ filter, sharedBy });
    }
  }, [filter, sharedBy]);

  const viewedFilterId = filter?.id;
  useEffect(() => {
    if (viewedFilterId) {
      trackEvent("filter_viewed", {
        filterId: viewedFilterId,
        source: "share_link",
      });
    }
  }, [viewedFilterId]);

  const openFilter = useCallback(
    (filter: PublicFilterListDTO, sharedBy: string | null = null) => {
      setSharedFilter({
        filter,
        sharedBy,
      });
    },
    [],
  );

  const closeFilter = useCallback(() => {
    setSharedFilter(null);
    void setShareParams(null);
  }, [setShareParams]);

  const contextValue = useMemo(
    () => ({ openFilter, closeFilter }),
    [openFilter, closeFilter],
  );

  return (
    <FilterShareContext.Provider value={contextValue}>
      {children}
      {sharedFilter && (
        <SharedFilterDialog
          filter={sharedFilter.filter}
          sharedBy={sharedFilter.sharedBy}
          open={!!sharedFilter}
          onOpenChange={(open) => !open && closeFilter()}
        />
      )}
    </FilterShareContext.Provider>
  );
}

export function useFilterShare() {
  const context = use(FilterShareContext);
  if (!context) {
    throw new Error("useFilterShare must be used within FilterShareProvider");
  }
  return context;
}
