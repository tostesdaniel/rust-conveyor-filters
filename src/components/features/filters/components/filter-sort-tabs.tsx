"use client";

import { trackEvent } from "@/utils/rybbit";
import type { inferParserType } from "nuqs";

import { filterSortOptions } from "@/types/filter-sorting";
import { searchParams as searchParamsDef } from "@/config/search-params";
import { useFilterSearchParams } from "@/hooks/use-filter-search-params";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function FilterSortTabs() {
  const [searchParams, setSearchParams] = useFilterSearchParams();

  const handleTabChange = (value: string) => {
    trackEvent("browse_sort_changed", { sort: value });
    void setSearchParams({
      sort: value as inferParserType<typeof searchParamsDef.sort>,
    });
  };

  return (
    <Tabs
      value={searchParams.sort}
      onValueChange={handleTabChange}
      className='-mt-0.5 pb-5'
    >
      <TabsList>
        {filterSortOptions.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            <option.icon className='hidden min-[412px]:block' />
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
