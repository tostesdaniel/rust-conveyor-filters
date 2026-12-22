import type { Metadata } from "next";
import type { FAQPage, WithContext } from "schema-dts";

import { JsonLd } from "@/components/shared/json-ld";

import { hostingCopy } from "./content";
import { PineCta } from "./cta";
import { Island } from "./island";
import { IslandBuilder } from "./island-builder";
import { MAP_SEEDS } from "./island-terrain";
import { formatUsd, PINE_PACKAGES } from "./server-sizing";

export const metadata: Metadata = {
  title: "Rust Server Hosting: Rent Your Own Island",
  description:
    "Choose how many players and how big a map, and see what your own Rust server costs at Pine Hosting, our hosting partner. From $14.99 a month. Affiliate.",
  alternates: { canonical: "/hosting" },
};

export default function HostingPage() {
  const c = hostingCopy;

  const faqJsonLd: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: c.faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  return (
    <div className='full-bleed -mt-6 lg:-mt-8'>
      <JsonLd data={faqJsonLd} />

      <section className='bg-linear-to-b from-[#d5f0f7] via-[#bfe6f1] to-background dark:from-[#071a33] dark:via-[#0b2a49]'>
        <IslandBuilder>
          <h1 className='text-5xl leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl'>
            Rent an island for your friends
          </h1>
          <p className='mt-5 text-lg/7 text-pretty'>
            On your own Rust server, you pick the map, make the rules and decide
            when it wipes. Pine Hosting keeps it running, from $14.99 a month.
          </p>
          <p className='mt-3 mb-8 text-sm text-pretty text-foreground/75'>
            {c.disclosure}
          </p>
        </IslandBuilder>
      </section>

      <section className='mx-auto max-w-6xl px-6 pt-16 lg:pt-24'>
        <h2 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
          Or let Pine choose
        </h2>
        <p className='mt-4 max-w-2xl text-pretty text-muted-foreground'>
          All three buttons open the same order form, set to Pine&apos;s
          smallest plan. For Performance or Extreme, pick the slots, RAM and CPU
          shown here.
        </p>
        <ul className='mt-8 divide-y border-y'>
          {PINE_PACKAGES.map((p) => (
            <li
              key={p.name}
              className='grid grid-cols-[1fr_auto] items-center gap-x-8 gap-y-3 py-6 md:grid-cols-[11rem_minmax(0,1fr)_7rem_auto]'
            >
              <h3 className='text-2xl font-semibold tracking-tight'>
                {p.name}
              </h3>
              <p className='order-1 col-span-2 text-pretty text-muted-foreground md:order-0 md:col-span-1'>
                <span className='text-foreground'>
                  {c.packages[p.name as keyof typeof c.packages]}
                </span>
                <br />
                {p.slots.slots} slots, {p.ram.gb} GB of RAM, {p.cpu.percent}%
                CPU
              </p>
              <p className='text-right text-2xl tabular-nums'>
                {formatUsd(p.totalCents)}
              </p>
              <PineCta
                variant='outline'
                className='order-2 col-span-2 h-11 px-5 md:order-0 md:col-span-1 md:w-44'
              >
                Rent {p.name}
              </PineCta>
            </li>
          ))}
        </ul>
      </section>

      <section className='mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-6 pt-24 lg:grid-cols-2 lg:pt-32'>
        <div>
          <h2 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
            Pine does the dull part
          </h2>
          <p className='mt-5 text-lg/8 text-pretty text-muted-foreground'>
            They look after the machine, filter out DDoS attacks and update Rust
            each time the server restarts. Oxide and Carbon are in a dropdown,
            so you don&apos;t install them by hand. If you&apos;re moving from
            another host, they&apos;ll copy your files over for free. Support is
            there day and night if something breaks.
          </p>
        </div>
        <div>
          <h2 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
            You do the rest
          </h2>
          <p className='mt-5 text-lg/8 text-pretty text-muted-foreground'>
            You choose the seed and the plugins, and you decide who gets banned.
            After every forced wipe, check that your plugins still work, because
            Rust updates can break them. You also have to get people to turn up,
            and no host can do that for you.
          </p>
        </div>
      </section>

      <section className='mx-auto max-w-6xl px-6 pt-24 pb-24 lg:pt-32'>
        <h2 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
          Before you pay
        </h2>
        <dl className='mt-10 space-y-9'>
          {c.faq.map((item) => (
            <div
              key={item.q}
              className='grid gap-x-16 gap-y-2 lg:grid-cols-[1fr_1.4fr]'
            >
              <dt className='text-lg font-medium text-balance'>{item.q}</dt>
              <dd className='text-pretty text-muted-foreground'>{item.a}</dd>
            </div>
          ))}
        </dl>
        <p className='mt-16 max-w-2xl text-sm text-pretty text-muted-foreground'>
          We checked these prices on {c.pricesCheckedOn}. They&apos;re in US
          dollars. We estimate RAM from Pine&apos;s own calculator and leave a
          fifth of it free. Pine has 4.9 out of 5 on Trustpilot, from about 850
          reviews.
        </p>
      </section>

      <section className='-mb-6 bg-linear-to-b from-background to-[#bfe6f1] lg:-mb-8 dark:to-[#0b2a49]'>
        <div className='mx-auto grid max-w-6xl items-center gap-x-12 px-6 pb-16 md:grid-cols-[1.1fr_1fr]'>
          <Island
            mapSize={3000}
            players={10}
            seed={MAP_SEEDS[0]}
            width={520}
            height={400}
            isQuiet
            className='sm:aspect-520/400'
          />
          <div>
            <h2 className='text-3xl font-semibold tracking-tight text-balance sm:text-4xl'>
              Start with a small one
            </h2>
            <p className='mt-4 text-lg/7 text-pretty'>
              For $14.99 a month you get 50 slots and 8 GB of RAM. If more
              people turn up, you can add more of both.
            </p>
            <PineCta className='mt-7 h-12 px-6 text-base'>
              Rent a small island
            </PineCta>
          </div>
        </div>
      </section>
    </div>
  );
}
