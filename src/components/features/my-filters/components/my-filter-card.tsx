"use client";

import { useState } from "react";
import Link from "next/link";
import { invalidateMyFilters } from "@/trpc/invalidate";
import { api } from "@/trpc/react";
import { formatCount } from "@/utils/format";
import { trackEvent } from "@/utils/rybbit";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CornerDownRight,
  Edit,
  EllipsisVertical,
  FolderInputIcon,
  GripVertical,
  ListPlusIcon,
  Trash,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import type { OwnerFilterDTO, SharedFilterDTO } from "@/types/filter";
import { useGetUserCategories } from "@/hooks/use-get-user-categories";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExportConveyorFilter } from "@/components/features/conveyor/export-conveyor-filter";
import ViewFilter from "@/components/features/filters/components/view-filter";
import { OutputContainerIcon } from "@/components/features/filters/filter-card/output-container-icon";
import { CategoryDropdownCheckbox } from "@/components/features/my-filters/categories/category-dropdown-checkbox";
import { ClearFilterCategory } from "@/components/features/my-filters/categories/clear-filter-category";
import { ClampedFilterName } from "@/components/features/my-filters/components/clamped-filter-name";
import { filterDraggableId } from "@/components/features/my-filters/hooks/use-sortable-hierarchy";
import { DeleteSharedFilterDialog } from "@/components/features/my-filters/shared-filters/delete-shared-filter-dialog";
import { PrivateShareDropdownItem } from "@/components/features/my-filters/shared-filters/private-share-dropdown-item";
import { ShareWithUserDialog } from "@/components/features/my-filters/shared-filters/share-with-user-dialog";
import { ItemIcon } from "@/components/shared/item-icon";
import { DeleteFilterForm } from "@/app/(site)/(app)/(stacked-layout)/my-filters/components/forms/delete-filter-form";

// Type guard to check if filter is owned
function isOwnerFilterDTO(
  filter: OwnerFilterDTO | SharedFilterDTO,
): filter is OwnerFilterDTO {
  return "isPublic" in filter && "order" in filter;
}

interface MyFilterCardProps {
  filter: OwnerFilterDTO | SharedFilterDTO;
  isFilterShared?: boolean;
}

export function MyFilterCard({
  filter,
  isFilterShared = false,
}: MyFilterCardProps) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
  const [isRemoveSharedFilterDialogOpen, setIsRemoveSharedFilterDialogOpen] =
    useState(false);
  const { data: categories } = useGetUserCategories();
  const isOwner = isOwnerFilterDTO(filter);

  // A fork of a private or deleted source has no public credit, so show the
  // owner a quiet "saved from a shared filter" note instead.
  const showSharedSourceNote =
    isOwner && filter.forkedFromId != null && filter.forkedFrom == null;

  const utils = api.useUtils();
  const saveToCollection = api.sharedFilter.saveToCollection.useMutation({
    onSuccess: async () => {
      await invalidateMyFilters(utils);
      toast.success("Saved to your collection");
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: filterDraggableId(filter.id),
    data: {
      type: "filter",
      categoryId: filter.categoryId,
      subCategoryId: filter.subCategoryId,
    },
    disabled: !isOwner,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      data-filter-id={filter.id}
      style={style}
      className='relative col-span-1 flex min-w-0 overflow-visible rounded-md shadow-xs'
    >
      {isOwner && (
        <button
          type='button'
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className='group absolute top-1/2 left-px z-10 flex h-10 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center focus-visible:outline-none active:cursor-grabbing'
          aria-label='Drag filter'
        >
          <div className='flex h-9 w-1 items-center justify-center rounded-full bg-foreground/70 ring-1 ring-card backdrop-blur-sm transition-all duration-150 group-hover:h-10 group-hover:w-5 group-hover:rounded-md group-hover:bg-foreground group-hover:backdrop-blur-none group-focus-visible:h-10 group-focus-visible:w-5 group-focus-visible:rounded-md group-focus-visible:bg-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 pointer-coarse:h-10 pointer-coarse:w-5 pointer-coarse:rounded-md pointer-coarse:bg-foreground'>
            <GripVertical
              className='size-4 text-card opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100'
              aria-hidden='true'
            />
          </div>
        </button>
      )}
      <div className='flex w-16 shrink-0 items-center justify-center rounded-l-md border-2 border-foreground/70 bg-card p-1.5 text-sm font-medium text-card-foreground'>
        <ItemIcon
          imagePath={filter.imagePath}
          version={filter.imageVersion}
          size='medium'
          alt='Collection image'
          width='64'
          height='64'
        />
      </div>
      <div className='flex flex-1 items-center justify-between overflow-hidden rounded-r-md border-2 border-l-0 border-card-foreground/70'>
        <div className='min-w-0 flex-1 overflow-hidden px-3 py-2 text-sm sm:px-4'>
          <ClampedFilterName
            name={filter.name}
            render={
              isFilterShared ? (
                <p className='font-medium text-foreground/85 transition-colors hover:text-foreground' />
              ) : (
                <Link
                  href={`/my-filters/edit/${filter.id}`}
                  className='block font-medium text-foreground/85 transition-colors hover:text-foreground'
                  onClick={() => {
                    trackEvent("my_filter_edit_clicked", {
                      filterId: filter.id,
                      source: "name",
                    });
                  }}
                />
              )
            }
          />
          <div className='flex items-center gap-1.5'>
            <p className='text-muted-foreground'>
              {formatCount(filter.filterItems.length, "item", "items")}
            </p>
            <OutputContainerIcon container={filter.outputContainer} />
          </div>
          {showSharedSourceNote && (
            <p className='truncate text-xs text-muted-foreground/75'>
              Saved from a filter shared with you
            </p>
          )}
        </div>
        <div className='flex shrink-0 items-center gap-x-2 pr-2'>
          <div className='flex items-center gap-x-4'>
            {isFilterShared && <ViewFilter filter={filter} variant='icon' />}
            <ExportConveyorFilter
              type='icon'
              source='my_filters'
              filter={filter.filterItems}
            />
          </div>

          {isFilterShared && (
            <div>
              <DeleteSharedFilterDialog
                filterId={filter.id}
                open={isRemoveSharedFilterDialogOpen}
                onOpenChange={setIsRemoveSharedFilterDialogOpen}
              />

              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      className='size-8 shrink-0 rounded-full'
                    />
                  }
                >
                  <span className='sr-only'>Open options</span>
                  <EllipsisVertical className='size-5' aria-hidden='true' />
                </DropdownMenuTrigger>
                <DropdownMenuContent className='min-w-48'>
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={saveToCollection.isPending}
                      closeOnClick={false}
                      onClick={() => {
                        saveToCollection.mutate({ filterId: filter.id });
                      }}
                    >
                      <FolderInputIcon />
                      {saveToCollection.isPending
                        ? "Saving..."
                        : "Save to my collection"}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setIsRemoveSharedFilterDialogOpen(true)}
                      className='text-destructive'
                    >
                      <Trash />
                      Remove
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {!isFilterShared && (
            <>
              <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete filter</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete this filter? This action
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <DeleteFilterForm
                    cardId={filter.id}
                    setOpen={setIsDeleteOpen}
                  />
                </AlertDialogContent>
              </AlertDialog>
              <ShareWithUserDialog
                filterId={filter.id}
                open={isShareDialogOpen}
                onOpenChange={setIsShareDialogOpen}
                setIsDialogOpen={setIsShareDialogOpen}
              />

              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      className='size-8 shrink-0 rounded-full'
                    />
                  }
                >
                  <span className='sr-only'>Open options</span>
                  <EllipsisVertical className='size-5' aria-hidden='true' />
                </DropdownMenuTrigger>
                <DropdownMenuContent className='min-w-60'>
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      render={
                        <Link
                          href={`/my-filters/edit/${filter.id}`}
                          onClick={() => {
                            trackEvent("my_filter_edit_clicked", {
                              filterId: filter.id,
                              source: "menu",
                            });
                          }}
                        />
                      }
                    >
                      <Edit />
                      Edit
                    </DropdownMenuItem>
                    <ViewFilter filter={filter} variant='dropdown' />
                    <DropdownMenuSeparator />
                    {isOwnerFilterDTO(filter) && (
                      <>
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger
                            disabled={categories?.length === 0}
                            className='data-disabled:pointer-events-none data-disabled:opacity-50'
                          >
                            <ListPlusIcon />
                            Assign to category
                          </DropdownMenuSubTrigger>
                          <DropdownMenuPortal>
                            <DropdownMenuSubContent>
                              {categories?.map((category) => (
                                <DropdownMenuGroup key={category.id}>
                                  {/*  Main Categories */}
                                  <CategoryDropdownCheckbox
                                    key={category.id}
                                    category={category}
                                    filter={filter}
                                  />

                                  {/* Subcategories Submenu */}
                                  {category.subCategories.length > 0 && (
                                    <DropdownMenuSub defaultOpen>
                                      <DropdownMenuSubTrigger className='pl-8'>
                                        <CornerDownRight />
                                        <span>Subcategories</span>
                                      </DropdownMenuSubTrigger>
                                      <DropdownMenuSubContent>
                                        {category.subCategories.map(
                                          (subCategory) => (
                                            <CategoryDropdownCheckbox
                                              key={subCategory.id}
                                              category={subCategory}
                                              filter={filter}
                                              isSubCategory
                                            />
                                          ),
                                        )}
                                      </DropdownMenuSubContent>
                                    </DropdownMenuSub>
                                  )}
                                  {category !==
                                    categories[categories.length - 1] && (
                                    <DropdownMenuSeparator />
                                  )}
                                </DropdownMenuGroup>
                              ))}
                            </DropdownMenuSubContent>
                          </DropdownMenuPortal>
                        </DropdownMenuSub>

                        {/* Clear Category */}
                        <ClearFilterCategory
                          filter={filter}
                          isSubCategory={!!filter.subCategoryId}
                        />
                      </>
                    )}

                    <DropdownMenuSeparator />
                    <PrivateShareDropdownItem
                      filterId={filter.id}
                      setIsDialogOpen={setIsShareDialogOpen}
                    />
                    <ExportConveyorFilter
                      type='dropdown'
                      source='my_filters'
                      filter={filter.filterItems}
                    />
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      trackEvent("my_filter_delete_opened", {
                        filterId: filter.id,
                      });
                      setIsDeleteOpen(true);
                    }}
                    className='text-destructive'
                  >
                    <Trash2 />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
