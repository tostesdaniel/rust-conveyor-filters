import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import * as motion from "motion/react-client";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { SignUpButton } from "@/components/auth/auth-buttons";
import {
  HeaderSectionContainer,
  HeaderSectionContent,
  HeaderSectionDescription,
  HeaderSectionTitle,
} from "@/components/layout/header-sections";
import {
  revealGroup,
  revealItem,
  revealViewport,
} from "@/components/pages/landing/reveal";

export function Cta() {
  return (
    <div className='relative isolate overflow-hidden'>
      <HeaderSectionContainer>
        <motion.div
          initial='hidden'
          whileInView='visible'
          viewport={revealViewport}
          variants={revealGroup}
        >
          <HeaderSectionContent center>
            <motion.div variants={revealItem}>
              <HeaderSectionTitle className='text-4xl text-balance sm:text-5xl'>
                <span className='block'>Stop Wasting Time.</span>{" "}
                <span className='block'>Automate Like a Chad.</span>
              </HeaderSectionTitle>
            </motion.div>
            <motion.div variants={revealItem}>
              <HeaderSectionDescription className='leading-8 lg:text-lg/8'>
                Join hundreds of players who are already using Rust Conveyor
                Filters to dominate the game. Get started for free.
              </HeaderSectionDescription>
            </motion.div>
          </HeaderSectionContent>
          <motion.div
            variants={revealItem}
            className='mt-10 flex items-center justify-center gap-x-6'
          >
            <Button render={<SignUpButton />}>Get Started</Button>
            <Link
              href='/about'
              className={cn(buttonVariants({ variant: "link" }), "group")}
            >
              Learn More{" "}
              <ArrowRightIcon className='transition-transform group-hover:translate-x-0.5' />
            </Link>
          </motion.div>
        </motion.div>
      </HeaderSectionContainer>
      <svg
        viewBox='0 0 1024 1024'
        aria-hidden='true'
        className='absolute top-1/2 left-1/2 -z-10 size-[64rem] -translate-x-1/2 mask-[radial-gradient(closest-side,white,transparent)]'
      >
        <circle
          r={512}
          cx={512}
          cy={512}
          fill='url(#8d958450-c69f-4251-94bc-4e091a323369)'
          fillOpacity='0.7'
        />
        <defs>
          <radialGradient id='8d958450-c69f-4251-94bc-4e091a323369'>
            <stop stopColor='#4361ee' />
            <stop offset={1} stopColor='#4cc9f0' />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
