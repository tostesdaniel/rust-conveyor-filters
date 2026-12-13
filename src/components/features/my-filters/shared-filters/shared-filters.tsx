import { ChevronsUpDownIcon } from "lucide-react";

import type { SharedFilterDTO } from "@/types/filter";
import { useGetSharedFilters } from "@/hooks/useGetSharedFilters";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { CategoryHeading } from "@/components/features/my-filters/categories/category-heading";
import { MyFilterCard as FilterCard } from "@/components/features/my-filters/components/my-filter-card";
import { ShareTokenDisplay } from "@/components/features/my-filters/shared-filters/share-token-display";

export function SharedFilters() {
  const { data: sharedFilters } = useGetSharedFilters();

  if (!sharedFilters) return null;

  return (
    <div className='relative flex flex-col'>
      <Collapsible
        className={cn(
          "group max-w-[300px] space-y-2",
          "lg:absolute lg:right-0",
        )}
      >
        <div className='flex items-center gap-x-2 lg:justify-between'>
          <p className='text-sm font-medium'>Your share token</p>
          <CollapsibleTrigger
            render={
              <Button type='button' variant='ghost' className='w-9 p-0' />
            }
          >
            <ChevronsUpDownIcon />
            <span className='sr-only'>Toggle share token</span>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <ShareTokenDisplay />
        </CollapsibleContent>
      </Collapsible>

      {sharedFilters.map(
        ({ senderUsername, uncategorizedFilters, categories }, index) => (
          <section
            className={cn(
              "my-6",
              index % 2 !== 0 && "mt-12 border-t-2 border-primary pt-12",
            )}
            key={`${senderUsername}-${index}`}
          >
            <h2 className='mb-4 text-xl font-bold tracking-tight text-primary'>
              <span className='sr-only'>Filters shared by </span>
              <span aria-hidden='true' className='text-secondary-foreground/85'>
                Shared by{" "}
              </span>
              <span className='underline decoration-primary/30 decoration-2'>
                {senderUsername}
              </span>
            </h2>

            {uncategorizedFilters.length > 0 && (
              <section
                key={`${senderUsername}'s-uncategorized-filters`}
                className='my-6'
              >
                <CategoryHeading
                  title='No category'
                  filters={uncategorizedFilters}
                />
                <FilterGrid filters={uncategorizedFilters} />
              </section>
            )}

            {categories.map(({ id, name, filters, subCategories }) => (
              <section
                key={`${senderUsername}'s-category-${id}`}
                className='my-6'
              >
                <CategoryHeading title={name} filters={filters} />
                {filters.length > 0 ? (
                  <FilterGrid filters={filters} />
                ) : (
                  <EmptyCategory />
                )}

                {subCategories.map(({ id, name, filters }) => (
                  <div
                    key={`${senderUsername}'s-subcategory-${id}`}
                    className='ml-2 border-l border-border py-6 pl-3 sm:ml-6 sm:pl-6'
                  >
                    <CategoryHeading title={name} filters={filters} />
                    <FilterGrid filters={filters} />
                  </div>
                ))}
              </section>
            ))}
          </section>
        ),
      )}
    </div>
  );
}

function FilterGrid({ filters }: { filters: SharedFilterDTO[] }) {
  return (
    <ul className='mt-6 grid grid-cols-1 gap-5 min-[680px]:grid-cols-2 sm:gap-6 lg:grid-cols-3'>
      {filters.map((filter) => (
        <FilterCard key={filter.id} filter={filter} isFilterShared />
      ))}
    </ul>
  );
}

function EmptyCategory() {
  return (
    <p className='mt-4 mb-6 text-sm text-muted-foreground'>
      No filters in this category.
    </p>
  );
}
