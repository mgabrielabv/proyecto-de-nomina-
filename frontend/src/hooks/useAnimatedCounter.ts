import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { EASE_OUT } from '../constants';
import { useLowEndDevice } from './useLowEndDevice';

export function useAnimatedCounter(target: number, duration = 1.1): number {
  const reduce = useReducedMotion();
  const lowEnd = useLowEndDevice();
  const skip = reduce || lowEnd;
  const [value, setValue] = useState(skip ? target : 0);

  useEffect(() => {
    if (skip) {
      setValue(target);
      return;
    }
    const controls = animate(0, target, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => setValue(latest),
    });
    return () => controls.stop();
  }, [target, duration, skip]);

  return value;
}
