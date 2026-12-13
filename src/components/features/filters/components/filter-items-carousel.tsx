"use client";

import * as React from "react";
import { categoryMapping } from "@/utils/category-mapping";
import Autoplay from "embla-carousel-autoplay";
import { useInView } from "react-intersection-observer";

import type { FilterItemDTO } from "@/types/filter";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
  type CarouselOptions,
} from "@/components/ui/carousel";
import { getCategoryIcon } from "@/components/features/conveyor/category-icons";
import { ItemIcon } from "@/components/shared/item-icon";

export function FilterItemsCarousel({
  filterItems,
}: {
  filterItems: FilterItemDTO[];
}) {
  const [api, setApi] = React.useState<CarouselApi>();
  const [currentPage, setCurrentPage] = React.useState(1);
  const isMinWidth1300 = useMediaQuery("(min-width: 1300px)");
  const isMinWidth1200 = useMediaQuery("(min-width: 1200px)");
  const isMinWidth1024 = useMediaQuery("(min-width: 1024px)");
  const isMinWidth800 = useMediaQuery("(min-width: 800px)");
  const isMinWidth768 = useMediaQuery("(min-width: 768px)");
  const isMinWidth550 = useMediaQuery("(min-width: 550px)");
  const isMinWidth440 = useMediaQuery("(min-width: 440px)");
  const isMinWidth360 = useMediaQuery("(min-width: 360px)");
  const [autoplay] = React.useState(() =>
    Autoplay({
      delay: 3000,
      stopOnMouseEnter: true,
      stopOnInteraction: false,
      playOnInit: false,
    }),
  );
  const { ref, inView } = useInView({ threshold: 0.5 });

  React.useEffect(() => {
    if (!api) {
      return;
    }

    setCurrentPage(api.selectedScrollSnap() + 1);

    const onSelect = () => {
      setCurrentPage(api.selectedScrollSnap() + 1);
      autoplay.play();
    };

    api.on("select", onSelect);

    return () => {
      api.off("select", onSelect);
    };
  }, [api, autoplay]);

  React.useEffect(() => {
    if (inView && api?.canScrollNext()) {
      autoplay.play();
    } else {
      autoplay.stop();
    }
  }, [api, inView, autoplay]);

  const itemsPerPage = React.useMemo(() => {
    if (isMinWidth1300) return 6;
    if (isMinWidth1200) return 5;
    if (isMinWidth1024) return 4;
    if (isMinWidth800) return 6;
    if (isMinWidth768) return 5;
    if (isMinWidth550) return 6;
    if (isMinWidth440) return 5;
    if (isMinWidth360) return 4;
    return 3;
  }, [
    isMinWidth360,
    isMinWidth440,
    isMinWidth550,
    isMinWidth768,
    isMinWidth800,
    isMinWidth1024,
    isMinWidth1200,
    isMinWidth1300,
  ]);

  const carouselOpts: CarouselOptions = React.useMemo(
    () => ({
      slidesToScroll: 3,
      breakpoints: {
        "(min-width: 360px)": { slidesToScroll: 4 },
        "(min-width: 440px)": { slidesToScroll: 5 },
        "(min-width: 550px)": { slidesToScroll: 6 },
        "(min-width: 768px)": { slidesToScroll: 5 },
        "(min-width: 800px)": { slidesToScroll: 6 },
        "(min-width: 1024px)": { slidesToScroll: 4 },
        "(min-width: 1200px)": { slidesToScroll: 5 },
        "(min-width: 1300px)": { slidesToScroll: 6 },
      },
    }),
    [],
  );

  const getItemRangeText = React.useMemo(() => {
    if (filterItems.length === 0) return "No items";

    const currentEndIndex = Math.min(
      currentPage * itemsPerPage,
      filterItems.length,
    );
    const currentStartIndex = Math.max(currentEndIndex - itemsPerPage + 1, 1);
    const totalDigits = String(filterItems.length).length;
    return (
      <>
        Showing{" "}
        <strong
          className='inline-block text-right tabular-nums'
          style={{ minWidth: `${totalDigits * 2 + 1}ch` }}
        >
          {currentStartIndex === currentEndIndex
            ? currentEndIndex
            : `${currentStartIndex}-${currentEndIndex}`}
        </strong>
        {" of "}
        <strong className='tabular-nums'>{filterItems.length}</strong>{" "}
        {filterItems.length === 1 ? "item" : "items"}
      </>
    );
  }, [currentPage, filterItems.length, itemsPerPage]);

  return (
    <div ref={ref}>
      <Carousel
        setApi={setApi}
        opts={{
          align: "start",
          ...carouselOpts,
        }}
        plugins={[autoplay]}
      >
        <CarouselContent className='py-0.5'>
          {filterItems.map((filterItem) => {
            const { item, category } = filterItem;
            const isCategory = !item;
            const key = item ? `${item.name}` : `${category?.name}`;
            const categoryKey = Object.keys(categoryMapping).find(
              (key) => categoryMapping[key] === category?.name,
            );
            const CategoryIcon = getCategoryIcon(categoryKey!);

            return (
              <CarouselItem
                key={key}
                className='basis-1/3 min-[360px]:basis-1/4 min-[440px]:basis-1/5 min-[550px]:basis-1/6 min-[768px]:basis-1/5 min-[800px]:basis-1/6 min-[1024px]:basis-1/4 min-[1200px]:basis-1/5 min-[1300px]:basis-1/6'
              >
                <Card className='p-1'>
                  <CardContent className='relative aspect-square items-center justify-center p-0'>
                    {isCategory ? (
                      <div className='flex h-full w-full flex-col items-center justify-center'>
                        <div className='flex flex-1 items-center justify-center'>
                          <CategoryIcon className='size-8' />
                        </div>
                        <p
                          title={category?.name}
                          className='-mx-0.5 mt-1 w-[calc(100%+4px)] truncate text-center text-[10px] font-bold tracking-tighter lg:max-xl:text-[9px]'
                        >
                          {category?.name}
                        </p>
                      </div>
                    ) : (
                      <ItemIcon
                        imagePath={item.imagePath}
                        version={item.iconVersion}
                        size='medium'
                        alt={item.name}
                        fill
                        sizes='80px'
                        style={{ objectFit: "cover" }}
                        unoptimized
                      />
                    )}
                  </CardContent>
                </Card>
              </CarouselItem>
            );
          })}
        </CarouselContent>
      </Carousel>
      <div className='py-2 text-center text-sm text-muted-foreground'>
        {getItemRangeText}
      </div>
    </div>
  );
}
