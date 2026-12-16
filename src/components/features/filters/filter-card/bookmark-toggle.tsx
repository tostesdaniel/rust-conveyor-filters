"use client";

import { useMemo } from "react";
import { api } from "@/trpc/react";
import { trackEvent } from "@/utils/rybbit";
import { BookmarkIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { useEngagementScore } from "@/hooks/use-engagement-score";
import { Toggle } from "@/components/ui/toggle";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentUser } from "@/components/auth/session";

interface BookmarkToggleProps extends React.ComponentProps<typeof Toggle> {
  filterId: number;
  initialBookmarked?: boolean;
}

export function BookmarkToggle({
  filterId,
  initialBookmarked = false,
  ...props
}: BookmarkToggleProps) {
  const { isLoaded, isSignedIn } = useCurrentUser();

  const { data: bookmarkedFilters, isLoading } = api.bookmark.getAll.useQuery(
    undefined,
    {
      enabled: isLoaded && isSignedIn && !initialBookmarked,
    },
  );

  // Create a Set of bookmarked filter IDs for efficient lookup
  const bookmarkedFilterIds = useMemo(() => {
    if (!bookmarkedFilters) return new Set<number>();
    return new Set(bookmarkedFilters.map((bookmark) => bookmark.filterId));
  }, [bookmarkedFilters]);

  // Determine bookmark status: use initialBookmarked if provided, otherwise check the fetched list
  const isBookmarked = useMemo(() => {
    if (initialBookmarked) return true;
    if (!isLoaded || !isSignedIn) return false;
    return bookmarkedFilterIds.has(filterId);
  }, [initialBookmarked, isLoaded, isSignedIn, bookmarkedFilterIds, filterId]);

  const utils = api.useUtils();
  const { trackAction } = useEngagementScore();
  const mutation = api.bookmark.toggle.useMutation({
    onSuccess: (data) => {
      trackEvent("filter_bookmark_toggled", {
        filterId,
        bookmarked: String(data.bookmarked),
      });
      if (data.bookmarked) {
        trackAction("bookmarkOn");
      }
      toast.success(
        data.bookmarked ? "Filter bookmarked" : "Filter unbookmarked",
      );
    },
    onError: (err) => {
      if (err.data?.code === "UNAUTHORIZED") {
        toast.error("You must be signed in to bookmark a filter");
      } else {
        toast.error("An error occurred while bookmarking the filter");
      }
    },
    onSettled: () => {
      return utils.bookmark.getAll.invalidate();
    },
  });

  const showBookmarked = mutation.isPending ? !isBookmarked : isBookmarked;

  return (
    <Tooltip>
      <TooltipTrigger render={<span className='-my-3 inline-flex' />}>
        <Toggle
          aria-label='Bookmark filter'
          className='group hover:bg-muted/50 aria-pressed:bg-transparent hover:aria-pressed:bg-muted/50'
          onPressedChange={() => {
            if (!mutation.isPending) mutation.mutate({ filterId });
          }}
          pressed={showBookmarked}
          {...props}
        >
          {isLoading ? (
            <Loader2Icon className='size-4 animate-spin' />
          ) : (
            <BookmarkIcon className='size-4 group-data-pressed:fill-current' />
          )}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>
        {showBookmarked ? "Remove bookmark" : "Bookmark filter"}
      </TooltipContent>
    </Tooltip>
  );
}
