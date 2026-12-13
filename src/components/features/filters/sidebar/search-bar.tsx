"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/utils/rybbit";
import { InfoIcon, SearchIcon } from "lucide-react";
import { useDebounceValue } from "usehooks-ts";

import { MAX_SEARCH_LENGTH } from "@/config/search-params";
import { useFilterSearchParams } from "@/hooks/use-filter-search-params";
import { Label } from "@/components/ui/label";
import { SidebarInput } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function SearchBar() {
  const [{ search }, setSearchParams] = useFilterSearchParams();
  const [settledSearch] = useDebounceValue(search, 1000);

  const previousSearchRef = useRef<string | undefined>(settledSearch);

  useEffect(() => {
    if (settledSearch !== previousSearchRef.current) {
      const query = settledSearch.trim().toLowerCase();
      if (query.length > 0) {
        // Free text from strangers; Rybbit drops the whole event past 2 KB.
        trackEvent("browse_searched", { query: query.slice(0, 100) });
      }
      previousSearchRef.current = settledSearch;
    }
  }, [settledSearch]);

  return (
    <Tooltip>
      <div className='flex items-center gap-2'>
        <div className='relative'>
          <SearchIcon className='absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground' />
          <Label htmlFor='search-bar' className='sr-only'>
            Search filters
          </Label>
          <SidebarInput
            id='search-bar'
            placeholder='Search filters...'
            className='px-7'
            value={search}
            onChange={(e) => void setSearchParams({ search: e.target.value })}
            maxLength={MAX_SEARCH_LENGTH}
            enterKeyHint='search'
          />
          <TooltipTrigger className='absolute top-1/2 right-2 size-4 -translate-y-1/2'>
            <InfoIcon className='size-4 text-muted-foreground' />
          </TooltipTrigger>
          <TooltipContent sideOffset={4} side='right'>
            <p>
              Search for filters by name, description, item names or category
              names.
            </p>
          </TooltipContent>
        </div>
      </div>
    </Tooltip>
  );
}
