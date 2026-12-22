DROP INDEX IF EXISTS "filters_popularity_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "filters_created_at_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "filters_updated_at_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "filters_export_count_idx";--> statement-breakpoint
CREATE INDEX "bookmarks_author_filter_idx" ON "bookmarks" USING btree ("author_id","filter_id");--> statement-breakpoint
CREATE INDEX "bookmarks_filter_idx" ON "bookmarks" USING btree ("filter_id");--> statement-breakpoint
CREATE INDEX "filter_events_filter_idx" ON "filter_events" USING btree ("filter_id");--> statement-breakpoint
CREATE INDEX "filter_items_filter_position_idx" ON "filter_items" USING btree ("filter_id","position");--> statement-breakpoint
CREATE INDEX "filters_author_category_order_idx" ON "filters" USING btree ("author_id","category_id","order");--> statement-breakpoint
CREATE INDEX "filters_category_idx" ON "filters" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "filters_sub_category_idx" ON "filters" USING btree ("sub_category_id");--> statement-breakpoint
CREATE INDEX "shared_filters_filter_idx" ON "shared_filters" USING btree ("filter_id");--> statement-breakpoint
CREATE INDEX "shared_filters_share_token_idx" ON "shared_filters" USING btree ("share_token_id");--> statement-breakpoint
CREATE INDEX "user_sub_categories_parent_idx" ON "user_sub_categories" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "user_categories_user_idx" ON "user_categories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "filters_popularity_idx" ON "filters" USING btree ("popularity_score" DESC NULLS FIRST,"id") WHERE "filters"."is_public";--> statement-breakpoint
CREATE INDEX "filters_created_at_idx" ON "filters" USING btree ("created_at" DESC NULLS FIRST,"id") WHERE "filters"."is_public";--> statement-breakpoint
CREATE INDEX "filters_updated_at_idx" ON "filters" USING btree ("updated_at" DESC NULLS FIRST,"id") WHERE "filters"."is_public";--> statement-breakpoint
CREATE INDEX "filters_export_count_idx" ON "filters" USING btree ("export_count" DESC NULLS FIRST,"id") WHERE "filters"."is_public";--> statement-breakpoint
DROP TRIGGER IF EXISTS update_filter_search_vector_from_items_trigger ON public.filter_items;--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.trigger_update_filter_search_vector_from_items() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM update_filter_search_vector(c.filter_id)
    FROM (SELECT DISTINCT filter_id FROM new_rows) c;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_filter_search_vector(c.filter_id)
    FROM (SELECT DISTINCT filter_id FROM old_rows) c;
  ELSE
    -- Reordering or changing amounts doesn't affect search, so only rebuild when items changed.
    PERFORM update_filter_search_vector(c.filter_id)
    FROM (
      (SELECT filter_id, item_id FROM new_rows EXCEPT SELECT filter_id, item_id FROM old_rows)
      UNION
      (SELECT filter_id, item_id FROM old_rows EXCEPT SELECT filter_id, item_id FROM new_rows)
    ) c
    GROUP BY c.filter_id;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER update_filter_search_vector_items_insert AFTER INSERT ON public.filter_items REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.trigger_update_filter_search_vector_from_items();--> statement-breakpoint
CREATE TRIGGER update_filter_search_vector_items_update AFTER UPDATE ON public.filter_items REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.trigger_update_filter_search_vector_from_items();--> statement-breakpoint
CREATE TRIGGER update_filter_search_vector_items_delete AFTER DELETE ON public.filter_items REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.trigger_update_filter_search_vector_from_items();
