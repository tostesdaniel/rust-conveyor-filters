import { getAuthorsByIds } from "@/services/users";

import type { ConveyorFilter, ConveyorFilterWithAuthor } from "@/types/filter";

const noAuthor = () => ({ author: null, badges: [], creatorUsername: null });

export async function enrichWithAuthor(
  filters: ConveyorFilter[],
): Promise<ConveyorFilterWithAuthor[]> {
  try {
    const authors = await getAuthorsByIds([
      ...new Set(filters.map((filter) => filter.authorId)),
    ]);

    return filters.map((filter) => {
      const author = authors.get(filter.authorId);
      if (!author) {
        return { ...filter, ...noAuthor() };
      }
      return {
        ...filter,
        author: author.displayName,
        badges: author.badges,
        creatorUsername: author.username,
      };
    });
  } catch {
    return filters.map((filter) => ({ ...filter, ...noAuthor() }));
  }
}
