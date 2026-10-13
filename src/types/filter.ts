import type { BadgeType } from "@/types/badges";
import { Filter, FilterItem, Item, type Category } from "@/db/schema";

export interface ConveyorFilterWithAuthor extends ConveyorFilter {
  author: string | null;
  badges: BadgeType[];
  /** The author's Username, for the `/users/[username]` profile link */
  creatorUsername: string | null;
}

export interface ConveyorFilter extends Filter {
  filterItems: ConveyorFilterItem[];
  outputContainer: Item | null;
}

export interface ConveyorFilterItem extends FilterItem {
  item: Item | null;
  category: Category | null;
}

export type {
  PublicFilterListDTO,
  FilterItemDTO,
  FilterTagDTO,
  ForkAttributionDTO,
  OwnerFilterDTO,
  OutputContainerDTO,
  SharedFilterDTO,
} from "@/types/dto/public-filter";
export type { BookmarkDTO } from "@/types/dto/bookmark";
