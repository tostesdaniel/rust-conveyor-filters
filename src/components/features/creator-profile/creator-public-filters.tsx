"use client";

import { useState } from "react";
import type {
  CreatorPublicCategory,
  CreatorPublicHierarchy,
} from "@/data/creator-public";

import type { PublicFilterListDTO } from "@/types/filter";
import { Button } from "@/components/ui/button";
import { FilterCard } from "@/components/features/filters/filter-card/filter-card";
import { Typography } from "@/components/shared/typography";

const FILTERS_PER_STEP = 12;

function CategorySectionTitle({
  title,
  nested,
}: {
  title: string;
  nested?: boolean;
}) {
  return (
    <h2
      className={
        nested
          ? "text-sm leading-6 font-semibold wrap-anywhere text-muted-foreground"
          : "text-lg leading-7 font-semibold tracking-tight wrap-anywhere sm:text-xl"
      }
    >
      {title}
    </h2>
  );
}

function FilterGrid({ filters }: { filters: PublicFilterListDTO[] }) {
  const [visibleCount, setVisibleCount] = useState(FILTERS_PER_STEP);
  const hiddenCount = filters.length - visibleCount;

  return (
    <>
      <ul className='mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2'>
        {filters.slice(0, visibleCount).map((filter) => (
          <li
            key={filter.id}
            className='row-span-3 grid grid-cols-1 grid-rows-subgrid'
          >
            <FilterCard filter={filter} />
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <div className='mt-6 text-center'>
          <Button
            type='button'
            variant='outline'
            onClick={() => setVisibleCount((count) => count + FILTERS_PER_STEP)}
          >
            Show more ({hiddenCount} left)
          </Button>
        </div>
      )}
    </>
  );
}

export function CreatorPublicFilters({
  hierarchy,
}: {
  hierarchy: CreatorPublicHierarchy;
}) {
  const hasUncategorized = hierarchy.uncategorized.length > 0;
  const hasCategories = hierarchy.categories.length > 0;

  if (!hasUncategorized && !hasCategories) {
    return (
      <section className='py-12'>
        <Typography variant='p' className='text-muted-foreground'>
          No public filters yet.
        </Typography>
      </section>
    );
  }

  return (
    <div className='pt-2 pb-12'>
      {hasUncategorized ? (
        <section
          id='filters-uncategorized'
          className='scroll-mt-24 border-t border-border pt-10 not-first:mt-10 first:border-t-0 first:pt-0'
        >
          <CategorySectionTitle title='No category' />
          <FilterGrid filters={hierarchy.uncategorized} />
        </section>
      ) : null}

      {hierarchy.categories.map((category: CreatorPublicCategory) => (
        <section
          key={category.id}
          id={`filters-category-${category.id}`}
          className='scroll-mt-24 border-t border-border pt-10 not-first:mt-10 first:border-t-0 first:pt-0'
        >
          <CategorySectionTitle title={category.name} />
          {category.filters.length > 0 ? (
            <FilterGrid filters={category.filters} />
          ) : null}

          {category.subCategories.map((subCategory) => (
            <div
              key={subCategory.id}
              className='mt-8 rounded-xl bg-muted/30 p-4 sm:p-5 dark:bg-muted/15'
            >
              <CategorySectionTitle title={subCategory.name} nested />
              <FilterGrid filters={subCategory.filters} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
