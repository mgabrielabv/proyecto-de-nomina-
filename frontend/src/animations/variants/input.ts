import type { Variants } from 'framer-motion';
import { EASE, INPUT_FLOATING_OFFSET, SPRING } from '../../constants';

export const inputShellVariants: Variants = {
  rest: { y: 0 },
  shake: { x: [0, -6, 6, -4, 4, -2, 0], transition: { duration: 0.35, ease: EASE.inOut } },
};

export const floatingLabelVariants: Variants = {
  rest: { y: 0, scale: 1 },
  floated: {
    y: INPUT_FLOATING_OFFSET,
    scale: 0.72,
    transition: SPRING.soft,
  },
};
