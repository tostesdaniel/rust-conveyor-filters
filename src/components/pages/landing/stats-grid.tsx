import * as motion from "motion/react-client";

import { iconMap, type Stat } from "@/types/stats";
import { cn } from "@/lib/utils";
import {
  revealGroup,
  revealItem,
  revealViewport,
} from "@/components/pages/landing/reveal";

interface StatsGridProps {
  stats: Stat[];
  className?: string;
}

export function StatsGrid({ className, stats, ...props }: StatsGridProps) {
  return (
    <motion.dl
      aria-label='Key statistics'
      className={cn(
        "mt-16 grid grid-cols-1 gap-x-8 gap-y-16 text-center lg:grid-cols-3",
        className,
      )}
      viewport={revealViewport}
      initial='hidden'
      whileInView='visible'
      variants={revealGroup}
      {...props}
    >
      {stats.map(({ name, value, icon }) => {
        const Icon = iconMap[icon];

        return (
          <motion.div
            key={name}
            className='mx-auto flex max-w-xs flex-col gap-y-4'
            variants={revealItem}
          >
            <dt className='text-base/7 text-muted-foreground'>{name}</dt>
            <dd className='order-first text-3xl font-semibold tracking-tight sm:text-5xl'>
              <span className='flex items-center justify-center gap-x-4'>
                <Icon
                  className='size-7 text-muted-foreground sm:size-10'
                  aria-hidden='true'
                  role='presentation'
                />
                <span>{value.toLocaleString("en-US")}</span>
              </span>
            </dd>
          </motion.div>
        );
      })}
    </motion.dl>
  );
}
