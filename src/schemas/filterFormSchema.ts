import { z } from "zod";

import { MAX_FILTER_ITEMS, MAX_ITEM_AMOUNT } from "@/config/constants";
import { OUTPUT_CONTAINER_SHORTNAMES } from "@/lib/output-containers/container-table";
import { FILTER_SORT_TYPES } from "@/lib/utils/filter-sorting";

// Not .int(): inside the items union its error loses the field it belongs to.
const itemAmountSchema = z
  .number()
  .min(0, { error: "Must be 0 or more" })
  .max(MAX_ITEM_AMOUNT, { error: "Too large" })
  .refine(Number.isInteger, { error: "Must be a whole number" });

// Base schema without superRefine - used for partial updates
const baseFilterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters long" })
    .max(50),
  description: z
    .string()
    .min(2, { error: "Description must be at least 2 characters long" })
    .max(255)
    .or(z.literal("")),
  authorId: z.string().optional(), // set by the server when creating a new filter
  imagePath: z.string().min(1, { error: "You must select an image" }),
  category: z.object({
    categoryId: z.number().nullable().default(null),
    subCategoryId: z.number().nullable().default(null),
  }),
  // No default: updateFilter treats undefined as "not supplied", so a default
  // false unpublishes a public filter on every rename.
  isPublic: z.boolean().optional(),
  // No default, for the same reason as isPublic.
  outputContainer: z.enum(OUTPUT_CONTAINER_SHORTNAMES).nullable().optional(),
  items: z
    .array(
      z.union([
        z.object({
          itemId: z.number(),
          name: z.string(),
          imagePath: z.string(),
          iconVersion: z.string().nullable().optional(),
          max: itemAmountSchema,
          buffer: itemAmountSchema,
          min: itemAmountSchema,
        }),
        z.object({
          name: z.string(),
          categoryId: z.number(),
          max: itemAmountSchema,
          buffer: itemAmountSchema,
          min: itemAmountSchema,
        }),
      ]),
    )
    .refine((data) => data.length <= MAX_FILTER_ITEMS, {
      error: `You cannot have more than ${MAX_FILTER_ITEMS} items`,
    })
    .refine((data) => data.length > 0, {
      error: "You must have at least 1 item",
    })
    .refine(
      (data) => {
        type ItemEntry = {
          itemId: number;
          name: string;
          imagePath: string;
          max: number;
          buffer: number;
          min: number;
        };

        type CategoryEntry = {
          name: string;
          categoryId: number;
          max: number;
          buffer: number;
          min: number;
        };

        const itemIds = data
          .filter((item): item is ItemEntry => "itemId" in item)
          .map((item) => item.itemId);

        const categoryIds = data
          .filter((item): item is CategoryEntry => "categoryId" in item)
          .map((item) => item.categoryId);

        const hasUniqueItemIds = new Set(itemIds).size === itemIds.length;
        const hasUniqueCategoryIds =
          new Set(categoryIds).size === categoryIds.length;

        return hasUniqueItemIds && hasUniqueCategoryIds;
      },
      {
        error: "No duplicate items allowed",
      },
    ),
});

// Create accepts an optional fork source id (the Remix flow). The author
// snapshot is resolved server-side and never trusted from the client.
const createBaseSchema = baseFilterSchema.extend({
  forkedFromId: z.int().positive().optional(),
});

export const createFilterSchema = createBaseSchema.superRefine((data, ctx) => {
  // Only validate Latin characters if filter is public
  if (!data.isPublic) return;

  if (!validateNameLatinChars(data.name)) {
    ctx.addIssue({
      code: "custom",
      message:
        "Public filters: English letters only. For non-English characters, make filter private.",
      path: ["name"],
    });
  }

  if (!validateDescriptionLatinChars(data.description)) {
    ctx.addIssue({
      code: "custom",
      message:
        "Public filters: English letters only. For non-English characters, make filter private.",
      path: ["description"],
    });
  }
});

// Input and output differ here: category ids are optional going in, filled
// coming out. Form state holds the input, submit handlers get the output.
export type CreateFilterInput = z.input<typeof createFilterSchema>;
export type CreateFilter = z.output<typeof createFilterSchema>;

// When sort is set, the server re-sorts the filter's category by it after insert.
export const createFilterRequestSchema = createFilterSchema.safeExtend({
  sort: z.enum(FILTER_SORT_TYPES).optional(),
});

/**
 * Zod schema for updating existing filters with partial validation.
 *
 * All fields are optional since this is used for partial updates.
 * Does not include superRefine validation to avoid conflicts with partial data.
 * Server-side validation should be used for Latin character checking on updates.
 *
 * @example
 * ```typescript
 * const result = updateFilterSchema.safeParse({
 *   name: "Updated Name", // Only updating name
 *   isPublic: true
 * });
 * ```
 */
export const updateFilterSchema = baseFilterSchema.partial();

/**
 * Complete input schema for the updateFilter server action.
 *
 * Includes the partial filter data plus metadata fields for the update operation.
 * Used in server actions to handle filter updates with proper validation.
 *
 * @example
 * ```typescript
 * const result = updateFilterInputSchema.safeParse({
 *   data: { name: "Updated Name", isPublic: true },
 *   filterId: 123,
 *   removedItems: [...],
 *   addedItems: [...]
 * });
 * ```
 */
export const updateFilterInputSchema = z.object({
  data: updateFilterSchema,
  filterId: z.number(),
  removedItems: z
    .array(
      z.union([
        z.object({
          itemId: z.number(),
          name: z.string(),
          imagePath: z.string(),
          max: z.number(),
          buffer: z.number(),
          min: z.number(),
        }),
        z.object({
          categoryId: z.number(),
          name: z.string(),
          max: z.number(),
          buffer: z.number(),
          min: z.number(),
        }),
      ]),
    )
    .optional(),
  addedItems: z
    .array(
      z.union([
        z.object({
          itemId: z.number(),
          name: z.string(),
          imagePath: z.string(),
          max: itemAmountSchema,
          buffer: itemAmountSchema,
          min: itemAmountSchema,
        }),
        z.object({
          categoryId: z.number(),
          name: z.string(),
          max: itemAmountSchema,
          buffer: itemAmountSchema,
          min: itemAmountSchema,
        }),
      ]),
    )
    .optional(),
});

export function isLatinCharsOnly(text: string): boolean {
  const latinOnlyRegex = /^[a-zA-Z0-9\s\.,!?;:\-'"()&@#$%^*+={}[\]|\\<>/]*$/;
  return latinOnlyRegex.test(text);
}

export function validateNameLatinChars(name: string): boolean {
  return isLatinCharsOnly(name);
}

export function validateDescriptionLatinChars(description: string): boolean {
  return description === "" || isLatinCharsOnly(description);
}

/**
 * Validates if both name and description contain only Latin characters for public filters.
 *
 * Used in server actions to validate the complete filter data.
 * Handles null descriptions gracefully (treats as valid).
 *
 * @param name - The filter name to validate
 * @param description - The filter description to validate (can be null)
 * @returns True if both name and description contain only Latin characters
 *
 * @example
 * ```typescript
 * validatePublicFilterLatinChars("My Filter", "Great filter"); // true
 * validatePublicFilterLatinChars("My Filter", null);           // true
 * validatePublicFilterLatinChars("Мой фильтр", "Description"); // false
 * ```
 */
export function validatePublicFilterLatinChars(
  name: string,
  description: string | null,
): boolean {
  const nameIsValid = validateNameLatinChars(name);
  const descriptionIsValid =
    !description || validateDescriptionLatinChars(description);
  return nameIsValid && descriptionIsValid;
}
