import type { BadgeType } from "@/types/badges";

/**
 * Minimal item data for carousel/list display and export
 */
export interface FilterItemDTO {
  item: {
    name: string;
    imagePath: string;
    iconVersion: string | null;
    shortname: string;
  } | null;
  category: { name: string; id: number } | null;
  max: number;
  buffer: number;
  min: number;
  // Optional fields for editing (only present in OwnerFilterDTO)
  itemId?: number | null;
  categoryId?: number | null;
  createdAt?: Date;
}

export interface OutputContainerDTO {
  id: number;
  shortname: string;
  name: string;
  imagePath: string;
  iconVersion: string | null;
}

/**
 * Filter DTO for authenticated user's own filters
 * Includes owner-specific fields like isPublic, subCategoryId, and order
 */
export interface OwnerFilterDTO {
  id: number;
  name: string;
  description: string | null;
  imagePath: string;
  /** Icon version of the cover item, null once that item leaves the game. */
  imageVersion: string | null;
  isPublic: boolean;
  categoryId: number | null;
  subCategoryId: number | null;
  order: number;
  createdAt: Date;
  updatedAt: Date;
  filterItems: FilterItemDTO[];
  /** Source filter id when this is a fork (may already be deleted). */
  forkedFromId: number | null;
  /**
   * Source attribution, set only while the source is public. If forkedFromId is
   * set but this is null, the source is private or gone, and the owner sees a
   * "saved from a shared filter" note instead of public credit.
   */
  forkedFrom: ForkAttributionDTO | null;
  outputContainer: OutputContainerDTO | null;
}

/** The public source a fork came from. Set only while that source is public. */
export interface ForkAttributionDTO {
  id: number;
  name: string;
  author: string | null;
  creatorUsername: string | null;
}

/**
 * Filter DTO for filters received from others via sharing
 * Excludes order field (not relevant for received filters)
 */
export interface SharedFilterDTO {
  id: number;
  name: string;
  description: string | null;
  imagePath: string;
  imageVersion: string | null;
  categoryId: number | null;
  subCategoryId: number | null;
  createdAt: Date;
  updatedAt: Date;
  filterItems: FilterItemDTO[];
  outputContainer: OutputContainerDTO | null;
}

/**
 * Single AI-assigned tag attached to a public filter.
 */
export interface FilterTagDTO {
  slug: string;
  label: string;
  rank: number;
}

/**
 * Minimal filter for public list view
 * Extends base filter with author information
 */
export interface PublicFilterListDTO {
  id: number;
  name: string;
  description: string | null;
  imagePath: string;
  imageVersion: string | null;
  categoryId: number | null;
  createdAt: Date;
  updatedAt: Date;
  filterItems: FilterItemDTO[];
  author: string | null;
  badges: BadgeType[];
  /** The author's Username, for the `/users/[username]` profile link */
  creatorUsername: string | null;
  tags: FilterTagDTO[];
  remixCount: number;
  forkedFrom: ForkAttributionDTO | null;
  outputContainer: OutputContainerDTO | null;
}
