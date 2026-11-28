import type { Variants } from 'framer-motion';
import { DURATION, EASE } from '../../constants';

export const errorMessageVariants: Variants = {
  hidden: { opacity: 0, y: -4 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASE.out } },
  exit: { opacity: 0, y: -4, transition: { duration: DURATION.fast, ease: EASE.in } },
};

export const formShakeVariants: Variants = {
  rest: { x: 0 },
  shake: { x: [0, -4, 4, -2, 0], transition: { duration: 0.32, ease: EASE.inOut } },
};
