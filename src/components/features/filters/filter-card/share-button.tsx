import { trackEvent } from "@/utils/rybbit";
import { Share } from "lucide-react";
import { toast } from "sonner";

import { serializeShareLink } from "@/config/search-params";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useCurrentUser } from "@/components/auth/session";

export function ShareButton({ filterId }: { filterId: number }) {
  const { user } = useCurrentUser();

  const handleShare = async () => {
    const url = serializeShareLink(`${window.location.origin}/filters`, {
      share: filterId,
      by: user?.username ?? null,
    });

    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard");
      trackEvent("filter_share_link_copied", { filterId });
    } catch (err) {
      toast.error("Failed to copy share link");
    }
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='hover:bg-transparent hover:text-muted-foreground'
            onClick={handleShare}
          />
        }
      >
        <Share />
      </TooltipTrigger>
      <TooltipContent>Share filter</TooltipContent>
    </Tooltip>
  );
}
