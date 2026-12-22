import {
  createSubCategory,
  createUserCategory,
  deleteMainCategory,
  deleteSubCategory,
  findExistingFilter,
  findExistingSubCategory,
  findExistingUserCategory,
  findFiltersInMainCategory,
  findFiltersInSubCategory,
  findParentCategoryById,
  findSubCategoryById,
  findUncategorizedFilters,
  getMaxOrderInCategory,
  getMaxOrderInSubCategory,
  getMaxOrderInUncategorized,
  moveFilterToCategory,
  moveFilterToSubCategory,
  moveFilterToUncategorized,
  renameMainCategory,
  renameSubCategory,
} from "@/data";
import {
  getUserCategories,
  getUserCategoryHierarchy,
} from "@/data/user-categories";
import { db } from "@/db";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { checkRateLimit } from "@/lib/rate-limit";
import { filters, subCategories, userCategories } from "@/db/schema";

import { createTRPCRouter, protectedProcedure } from "../trpc";

export const categoryRouter = createTRPCRouter({
  getAll: protectedProcedure.query(async ({ ctx }) => {
    return getUserCategories(ctx.userId);
  }),

  getHierarchy: protectedProcedure.query(async ({ ctx }) => {
    return getUserCategoryHierarchy(ctx.userId);
  }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        parentId: z.number().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existingCategory = input.parentId
        ? await findExistingSubCategory(input.name, ctx.userId, input.parentId)
        : await findExistingUserCategory(input.name, ctx.userId);

      if (existingCategory) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Category with this name already exists at this level",
        });
      }

      const allowed = await checkRateLimit(
        { prefix: "rl:category-create", tokens: 30, window: "1h" },
        ctx.userId,
      );
      if (!allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many categories created. Try again shortly.",
        });
      }

      if (input.parentId) {
        const parentCategory = await findParentCategoryById(
          input.parentId,
          ctx.userId,
        );

        if (!parentCategory) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Parent category not found",
          });
        }

        return await createSubCategory(input.name, ctx.userId, input.parentId);
      }

      return await createUserCategory(input.name, ctx.userId);
    }),

  rename: protectedProcedure
    .input(
      z.object({
        categoryId: z.number(),
        name: z.string().min(1).max(255),
        isSubCategory: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { categoryId, name, isSubCategory } = input;
      const { userId } = ctx;

      const allowed = await checkRateLimit(
        { prefix: "rl:category-rename", tokens: 40, window: "1h" },
        userId,
      );
      if (!allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many renames. Try again shortly.",
        });
      }

      if (isSubCategory) {
        await renameSubCategory({
          subCategoryId: categoryId,
          name,
          userId,
        });
      } else {
        await renameMainCategory({
          categoryId,
          name,
          userId,
        });
      }
      return { success: true };
    }),

  delete: protectedProcedure
    .input(
      z.object({
        categoryId: z.number(),
        isSubCategory: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { isSubCategory, categoryId } = input;
      const { userId } = ctx;

      const allowed = await checkRateLimit(
        { prefix: "rl:category-delete", tokens: 20, window: "1h" },
        userId,
      );
      if (!allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many deletions. Try again shortly.",
        });
      }

      try {
        await db.transaction(async (tx) => {
          const sourceCategoryFilters = isSubCategory
            ? await findFiltersInSubCategory(categoryId, ctx.userId, tx)
            : await findFiltersInMainCategory(categoryId, ctx.userId, tx);

          // Relocate filters if any exist
          if (sourceCategoryFilters.length > 0) {
            if (isSubCategory) {
              // Move filters from subcategory to parent category
              const parentCategoryId = sourceCategoryFilters[0].categoryId;
              if (!parentCategoryId) {
                throw new TRPCError({
                  code: "BAD_REQUEST",
                  message:
                    "Invalid subcategory: missing parent category. Request support in Discord.",
                });
              }
              const maxOrderInParent = await getMaxOrderInCategory(
                parentCategoryId,
                userId,
                tx,
              );
              const startingOrder = maxOrderInParent
                ? maxOrderInParent.order + 1
                : 0;

              const movePromises = sourceCategoryFilters.map((filter, index) =>
                moveFilterToCategory(
                  {
                    filterId: filter.id,
                    targetCategoryId: parentCategoryId,
                    authorId: userId,
                    newOrder: startingOrder + index,
                  },
                  tx,
                ),
              );

              await Promise.all(movePromises);
            } else {
              // Move filters from main category to uncategorized
              const maxOrderInUncategorized = await getMaxOrderInUncategorized(
                userId,
                tx,
              );
              const startingOrder = maxOrderInUncategorized
                ? maxOrderInUncategorized.order + 1
                : 0;

              const movePromises = sourceCategoryFilters.map((filter, index) =>
                moveFilterToUncategorized(
                  {
                    filterId: filter.id,
                    authorId: userId,
                    newOrder: startingOrder + index,
                  },
                  tx,
                ),
              );

              await Promise.all(movePromises);
            }
          }

          if (isSubCategory) {
            await deleteSubCategory(categoryId, ctx.userId, tx);
          } else {
            await deleteMainCategory(categoryId, ctx.userId, tx);
          }
        });

        return { success: true };
      } catch (error) {
        console.error("Error deleting category:", error);
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete category",
        });
      }
    }),

  updateOrder: protectedProcedure
    .input(
      z.object({
        categories: z.array(
          z.object({
            id: z.number(),
            order: z.number(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        await db.transaction(async (tx) => {
          await Promise.all(
            input.categories.map(({ id, order }) =>
              tx
                .update(userCategories)
                .set({ order })
                .where(
                  and(
                    eq(userCategories.id, id),
                    eq(userCategories.userId, ctx.userId),
                  ),
                ),
            ),
          );
        });

        return { success: true };
      } catch (error) {
        console.error("Error updating category order:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update category order",
        });
      }
    }),

  updateSubCategoryOrder: protectedProcedure
    .input(
      z.object({
        parentId: z.number(),
        subCategories: z.array(
          z.object({
            id: z.number(),
            order: z.number(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        await db.transaction(async (tx) => {
          await Promise.all(
            input.subCategories.map(({ id, order }) =>
              tx
                .update(subCategories)
                .set({ order })
                .where(
                  and(
                    eq(subCategories.id, id),
                    eq(subCategories.userId, ctx.userId),
                    eq(subCategories.parentId, input.parentId),
                  ),
                ),
            ),
          );
        });

        return { success: true };
      } catch (error) {
        console.error("Error updating subcategory order:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update subcategory order",
        });
      }
    }),

  manageFilterCategory: protectedProcedure
    .input(
      z.object({
        categoryId: z.number(),
        filterId: z.number(),
        isSubCategory: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { isSubCategory, filterId, categoryId } = input;

      try {
        await db.transaction(async (tx) => {
          const existingFilter = await findExistingFilter(
            filterId,
            ctx.userId,
            tx,
          );

          if (!existingFilter) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Filter not found",
            });
          }

          // Get current category filters for reordering
          const sourceCategoryFilters = existingFilter.subCategoryId
            ? await findFiltersInSubCategory(
                existingFilter.subCategoryId,
                ctx.userId,
                tx,
              )
            : existingFilter.categoryId
              ? await findFiltersInMainCategory(
                  existingFilter.categoryId,
                  ctx.userId,
                  tx,
                )
              : await findUncategorizedFilters(ctx.userId, tx);

          // Exclude the filter being moved from the source category
          const sourceUpdatePromises = sourceCategoryFilters
            .filter((f) => f.id !== filterId)
            .map((filter, index) =>
              tx
                .update(filters)
                .set({ order: index })
                .where(eq(filters.id, filter.id)),
            );

          if (isSubCategory) {
            const subCategory = await findSubCategoryById(
              categoryId,
              ctx.userId,
              tx,
            );

            if (!subCategory) {
              throw new TRPCError({
                code: "NOT_FOUND",
                message: "Subcategory not found",
              });
            }

            // Get max order in destination category
            const maxOrder = await getMaxOrderInSubCategory(
              subCategory.id,
              ctx.userId,
              tx,
            );
            const newOrder = maxOrder ? maxOrder.order + 1 : 0;

            // Update the filter's category and order
            await moveFilterToSubCategory(
              {
                filterId,
                targetSubCategoryId: subCategory.id,
                parentCategoryId: subCategory.parentId,
                authorId: ctx.userId,
                newOrder,
              },
              tx,
            );
          } else {
            // Main category
            const maxOrder = await getMaxOrderInCategory(
              categoryId,
              ctx.userId,
              tx,
            );

            const newOrder = maxOrder ? maxOrder.order + 1 : 0;

            await moveFilterToCategory(
              {
                filterId,
                targetCategoryId: categoryId,
                authorId: ctx.userId,
                newOrder,
              },
              tx,
            );
          }
          await Promise.all(sourceUpdatePromises);
        });

        return { success: true };
      } catch (error) {
        console.error(error);
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update filter category",
        });
      }
    }),

  clearFilterCategory: protectedProcedure
    .input(
      z.object({
        filterId: z.number(),
        isSubCategory: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        await db.transaction(async (tx) => {
          const currentFilter = await findExistingFilter(
            input.filterId,
            ctx.userId,
            tx,
          );

          if (!currentFilter) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Filter not found",
            });
          }

          const sourceFilters = currentFilter.subCategoryId
            ? await findFiltersInSubCategory(
                currentFilter.subCategoryId,
                ctx.userId,
                tx,
              )
            : currentFilter.categoryId
              ? await findFiltersInMainCategory(
                  currentFilter.categoryId,
                  ctx.userId,
                  tx,
                )
              : [];

          const sourceUpdatePromises = sourceFilters
            .filter((f) => f.id !== input.filterId)
            .map((filter, index) =>
              tx
                .update(filters)
                .set({ order: index })
                .where(eq(filters.id, filter.id)),
            );

          const isClearingFromSubCategory = !!currentFilter.subCategoryId;
          const hasParentCategory = currentFilter.categoryId;

          if (isClearingFromSubCategory && hasParentCategory) {
            const parentFilters = await findFiltersInMainCategory(
              currentFilter.categoryId!,
              ctx.userId,
              tx,
            );

            // Always set order to next available in parent category
            const newOrder = parentFilters.length;

            await moveFilterToCategory(
              {
                filterId: input.filterId,
                targetCategoryId: currentFilter.categoryId!,
                newOrder,
                authorId: ctx.userId,
              },
              tx,
            );

            await tx
              .update(filters)
              .set({
                subCategoryId: null,
                order: newOrder,
              })
              .where(
                and(
                  eq(filters.id, input.filterId),
                  eq(filters.authorId, ctx.userId),
                ),
              );
          } else {
            // For main category clearing
            const uncategorizedFilters = await findUncategorizedFilters(
              ctx.userId,
              tx,
            );

            const newOrder = uncategorizedFilters.length;

            await moveFilterToUncategorized(
              {
                filterId: input.filterId,
                authorId: ctx.userId,
                newOrder,
              },
              tx,
            );
          }

          await Promise.all(sourceUpdatePromises);
        });

        return { success: true };
      } catch (error) {
        console.error("Error clearing filter category:", error);
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to clear filter category",
        });
      }
    }),
});
