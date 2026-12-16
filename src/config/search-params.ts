import {
  createParser,
  createSerializer,
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type SingleParserBuilder,
  type UrlKeys,
} from "nuqs/server";

import { ITEM_CATEGORIES } from "@/config/constants";
import { MAX_FILTER_TAGS } from "@/lib/ai/tag-limits";
import { OUTPUT_CONTAINER_SHORTNAMES } from "@/lib/output-containers/container-table";

export const MAX_SEARCH_LENGTH = 100;
export const MAX_BROWSE_ITEMS = 5;
export const MAX_BROWSE_CATEGORIES = 5;

function cappedArrayOf<T>(item: SingleParserBuilder<T>, max: number) {
  const list = parseAsArrayOf(item);
  return createParser<T[]>({
    parse: (value) => {
      const parsed = list.parse(value);
      return parsed?.length ? [...new Set(parsed)].slice(0, max) : null;
    },
    serialize: list.serialize,
    eq: list.eq,
  });
}

export const searchParams = {
  search: createParser({
    parse: (value) => value.slice(0, MAX_SEARCH_LENGTH),
    serialize: (value: string) => value,
  }).withDefault(""),
  sort: parseAsStringLiteral([
    "popular",
    "new",
    "updated",
    "mostUsed",
  ]).withDefault("popular"),
  items: cappedArrayOf(parseAsString, MAX_BROWSE_ITEMS),
  categories: cappedArrayOf(
    parseAsStringLiteral(ITEM_CATEGORIES),
    MAX_BROWSE_CATEGORIES,
  ),
  tags: cappedArrayOf(parseAsString, MAX_FILTER_TAGS),
  container: parseAsStringLiteral(OUTPUT_CONTAINER_SHORTNAMES),
};

export const urlKeys: UrlKeys<typeof searchParams> = { search: "q" };

export const shareSearchParams = {
  share: parseAsInteger,
  by: parseAsString,
};

export const serializeShareLink = createSerializer(shareSearchParams);
