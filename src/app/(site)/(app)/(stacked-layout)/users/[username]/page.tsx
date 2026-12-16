import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCreatorPublicStats,
  getPublicFilterHierarchyForAuthor,
} from "@/data/creator-public";
import { getUserByUsername } from "@/services/users";
import { api, HydrateClient } from "@/trpc/server";
import { formatCount } from "@/utils/format";

import { siteConfig } from "@/config/site";
import {
  librarySynopsisLine,
  summarizeCreatorLibrary,
} from "@/components/features/creator-profile/creator-library-summary";
import { CreatorProfileJsonLd } from "@/components/features/creator-profile/creator-profile-json-ld";
import { CreatorProfileView } from "@/components/features/creator-profile/creator-profile-view";

type CreatorProfilePageProps = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({
  params,
}: CreatorProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  const user = await getUserByUsername(decoded);
  if (!user) {
    return { title: "User not found" };
  }

  const display = user.displayName ?? user.username;
  const [stats, hierarchy] = await Promise.all([
    getCreatorPublicStats(user.id),
    getPublicFilterHierarchyForAuthor(user.id),
  ]);
  const summary = summarizeCreatorLibrary(hierarchy);
  const synopsis = librarySynopsisLine(stats.publicFilterCount, summary);

  let description = `Browse public conveyor filters by ${display} (@${user.username}).`;
  if (stats.publicFilterCount > 0) {
    description += ` ${formatCount(stats.publicFilterCount, "public filter", "public filters")}, ${formatCount(stats.totalViews, "view", "views")}.`;
    if (synopsis) {
      description += ` ${synopsis}`;
    }
  } else {
    description += " No public filters yet.";
  }

  const canonical = `${siteConfig.url}/users/${user.username}`;
  const title = `${display} — Public filters`;

  return {
    title,
    description,
    alternates: { canonical },
    keywords: [
      "Rust conveyor filters",
      "Rust",
      user.username,
      ...(display !== user.username ? [display] : []),
    ],
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: "profile",
      url: canonical,
      title,
      description,
      siteName: siteConfig.name,
      username: user.username,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function CreatorPublicProfilePage({
  params,
}: CreatorProfilePageProps) {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  const user = await getUserByUsername(decoded);
  if (!user) {
    notFound();
  }

  await api.creator.getPublicProfile.prefetch({
    username: user.username,
  });

  return (
    <>
      <CreatorProfileJsonLd user={user} />
      <HydrateClient>
        <CreatorProfileView username={user.username} />
      </HydrateClient>
    </>
  );
}
