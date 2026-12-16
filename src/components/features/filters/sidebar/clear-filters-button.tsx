"use client";

import { X } from "lucide-react";

import { useFilterSearchParams } from "@/hooks/use-filter-search-params";
import { Button } from "@/components/ui/button";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export function ClearFiltersButton() {
  const [_, setSearchParams] = useFilterSearchParams();

  const handleClearFilters = () => {
    void setSearchParams(null, { scroll: true });
  };

  return (
    <SidebarGroup>
      <SidebarMenu>
        <SidebarMenuItem className='px-2'>
          <Button size='sm' className='w-full' onClick={handleClearFilters}>
            <X />
            Clear Filters
          </Button>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
