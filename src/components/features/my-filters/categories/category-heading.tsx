"use client";

import { GripVertical, PlusIcon } from "lucide-react";

import type { OwnerFilterDTO, SharedFilterDTO } from "@/types/filter";
import { useFilterSort } from "@/hooks/use-filter-sort";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CategoryHeadingDropdown } from "@/components/features/my-filters/categories/category-heading-dropdown";
import { CreateCategoryDialog } from "@/components/features/my-filters/categories/dialogs/create-category-dialog";
import { UncategorizedHeadingDropdown } from "@/components/features/my-filters/categories/uncategorized-heading-dropdown";
import { SortFilterButton } from "@/components/features/my-filters/components/sort-filter-button";

interface CategoryHeadingProps {
  title: string;
  withAction?: boolean;
  categoryId?: number;
  isSubCategory?: boolean;
  canCreateSubcategory?: boolean;
  filters: (OwnerFilterDTO | SharedFilterDTO)[];
  dragHandleRef?: (node: HTMLElement | null) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLElement>;
}

export function CategoryHeading({
  title,
  withAction = false,
  categoryId,
  isSubCategory = false,
  canCreateSubcategory = false,
  filters,
  dragHandleRef,
  dragHandleProps,
}: CategoryHeadingProps) {
  const { sortType, setSortType } = useFilterSort({
    filters,
    categoryId: categoryId ?? null,
    subCategoryId: isSubCategory
      ? (filters.find((filter) => filter.categoryId === categoryId)
          ?.subCategoryId ?? null)
      : null,
  });
  const showSortButton = filters.length > 1;

  return (
    <div className='border-b border-border pb-5 sm:flex sm:items-center sm:justify-between'>
      <div className='flex min-w-0 items-center gap-1.5'>
        {dragHandleRef && (
          <button
            type='button'
            ref={dragHandleRef}
            {...dragHandleProps}
            className='relative shrink-0 cursor-grab touch-none rounded p-1 text-muted-foreground after:absolute after:-inset-2.5 hover:text-foreground active:cursor-grabbing'
            aria-label={`Drag ${title}`}
          >
            <GripVertical className='size-4' aria-hidden='true' />
          </button>
        )}
        <h2 className='min-w-0 text-base leading-6 font-semibold wrap-anywhere'>
          {title}
        </h2>
      </div>
      {withAction && (
        <div className='mt-3 flex shrink-0 items-center gap-x-2 sm:mt-0 sm:ml-4'>
          <CreateCategoryDialog parentId={null}>
            <Button type='button' variant='ghost'>
              <PlusIcon />
              Create Category
            </Button>
          </CreateCategoryDialog>
          {showSortButton && (
            <div className='relative'>
              <SortFilterButton value={sortType} onValueChange={setSortType} />
              <Badge className='absolute -top-5 -right-5 scale-90 rotate-6 bg-[#99ff33] px-1.5 py-0 hover:bg-[#99ff33]/80'>
                New
              </Badge>
            </div>
          )}
          <UncategorizedHeadingDropdown categoryId={null} />
        </div>
      )}
      {!withAction && categoryId && (
        <div className='flex shrink-0 items-center gap-2'>
          {canCreateSubcategory && !isSubCategory && (
            <CreateCategoryDialog parentId={categoryId}>
              <Button type='button' variant='ghost'>
                <PlusIcon />
                Add Subcategory
              </Button>
            </CreateCategoryDialog>
          )}
          {showSortButton && (
            <SortFilterButton value={sortType} onValueChange={setSortType} />
          )}
          <CategoryHeadingDropdown
            categoryId={categoryId}
            isSubCategory={isSubCategory}
          />
        </div>
      )}
    </div>
  );
}
