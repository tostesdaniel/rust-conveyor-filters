"use client";

import { useRef } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ClampedFilterNameProps {
  name: string;
  render: React.ReactElement<Record<string, unknown>>;
}

export function ClampedFilterName({ name, render }: ClampedFilterNameProps) {
  const nameRef = useRef<HTMLSpanElement>(null);

  return (
    <Tooltip
      onOpenChange={(open, details) => {
        const el = nameRef.current;
        if (open && el && el.scrollHeight <= el.clientHeight) details.cancel();
      }}
    >
      <TooltipTrigger render={render}>
        <span
          ref={nameRef}
          dir='auto'
          className='line-clamp-2 text-left wrap-anywhere'
        >
          {name}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <span dir='auto' className='min-w-0 wrap-anywhere'>
          {name}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
