"use client";

import { trackEvent } from "@/utils/rybbit";
import { toast } from "sonner";

import { ITEM_CATEGORIES } from "@/config/constants";
import { MAX_BROWSE_CATEGORIES } from "@/config/search-params";
import { useFilterSearchParams } from "@/hooks/use-filter-search-params";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";

export function CategorySelection() {
  const [{ categories }, setSearchParams] = useFilterSearchParams();

  const handleCategoryClick = (category: (typeof ITEM_CATEGORIES)[number]) => {
    const currentCategories = categories || [];
    const isCurrentlySelected = currentCategories.includes(category);

    if (isCurrentlySelected) {
      trackEvent("browse_category_toggled", {
        category,
        selected: "false",
      });
      const next = currentCategories.filter((c) => c !== category);
      void setSearchParams({ categories: next.length ? next : null });
      return;
    }

    if (currentCategories.length >= MAX_BROWSE_CATEGORIES) {
      toast.warning("Category limit reached", {
        description: "You can only select up to 5 categories at a time.",
      });
      return;
    }

    trackEvent("browse_category_toggled", {
      category,
      selected: "true",
    });
    setSearchParams({
      categories: [...currentCategories, category],
    });
  };

  return (
    <SidebarGroup>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton className='font-semibold hover:bg-transparent active:bg-transparent'>
            Categories
            <span
              className={cn(
                "ml-auto text-xs",
                !categories?.length
                  ? "text-muted-foreground"
                  : categories.length <= 2
                    ? "text-green-600 dark:text-green-400"
                    : categories.length <= 4
                      ? "text-yellow-600 dark:text-yellow-400"
                      : "text-red-600 dark:text-red-400",
              )}
            >
              {categories?.length ?? 0}/5
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>

        <SidebarMenuSub className='gap-0.5'>
          {ITEM_CATEGORIES.map((category) => (
            <SidebarMenuSubItem key={category}>
              <SidebarMenuSubButton
                isActive={categories?.includes(category) ?? false}
                onClick={() => handleCategoryClick(category)}
                className='group cursor-pointer'
                render={<div />}
              >
                <Checkbox
                  className='group-hover:border-ring'
                  checked={categories?.includes(category) ?? false}
                  onCheckedChange={() => handleCategoryClick(category)}
                />
                <span>{category}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </SidebarMenu>
    </SidebarGroup>
  );
}
