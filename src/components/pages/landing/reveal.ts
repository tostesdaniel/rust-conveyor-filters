import type { Variants } from "motion/react";

export const revealViewport = { once: true, amount: 0.2 };

export const revealItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.23, 1, 0.32, 1] },
  },
};

export const revealGroup: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
