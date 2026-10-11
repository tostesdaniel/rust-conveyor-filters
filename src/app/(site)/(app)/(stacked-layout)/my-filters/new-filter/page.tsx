import { Metadata } from "next";
import { requireUserId } from "@/server/users";
import { api, HydrateClient } from "@/trpc/server";

import { FilterFormTour } from "@/components/features/my-filters/filter-form-tour";
import { Typography } from "@/components/shared/typography";

import NewFilterForm from "./new-filter-form";

export const metadata: Metadata = {
  title: "Create New Filter",
  description: "Create new conveyor filter.",
};

export default async function NewFilterPage({
  searchParams,
}: {
  searchParams: Promise<{ remixOf?: string; draft?: string }>;
}) {
  await requireUserId();

  const { remixOf, draft } = await searchParams;
  const remixOfId = remixOf ? Number(remixOf) : undefined;
  const validRemixId =
    remixOfId !== undefined && Number.isInteger(remixOfId) && remixOfId > 0
      ? remixOfId
      : undefined;

  await api.stats.getItems.prefetch();
  if (validRemixId) {
    await api.filter.getPublic.prefetch({ filterId: validRemixId });
  }

  return (
    <>
      <Typography variant='h1'>
        {validRemixId ? "Remix Filter" : "New Filter"}
      </Typography>
      <HydrateClient>
        <FilterFormTour>
          <NewFilterForm
            remixOf={validRemixId}
            restoreDraft={draft === "restore"}
          />
        </FilterFormTour>
      </HydrateClient>
    </>
  );
}
