import { CircleAlertIcon, RotateCcwIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface LoadErrorProps {
  title: string;
  onRetry: () => void;
  className?: string;
}

export function LoadError({ title, onRetry, className }: LoadErrorProps) {
  return (
    <div role='alert' className={cn("mt-6 text-center", className)}>
      <CircleAlertIcon className='mx-auto size-12' aria-hidden='true' />
      <h3 className='mt-2 text-sm font-semibold'>{title}</h3>
      <p className='mt-1 text-sm'>Something went wrong on our side.</p>
      <Button type='button' className='mt-6' onClick={() => onRetry()}>
        <RotateCcwIcon />
        Try again
      </Button>
    </div>
  );
}
