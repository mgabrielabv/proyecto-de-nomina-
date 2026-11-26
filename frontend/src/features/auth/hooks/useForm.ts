import { useCallback, useEffect, useRef, useState } from 'react';
import type { FieldErrors } from '../types';

export interface UseFormConfig<T extends object> {
  initialValues: T;
  validate: (values: T) => FieldErrors<T>;
}

export interface UseFormResult<T extends object> {
  values: T;
  touched: Partial<Record<keyof T, boolean>>;
  getError: (field: keyof T) => string | undefined;
  setField: (field: keyof T, value: string) => void;
  clearField: (field: keyof T) => void;
  handleBlur: (field: keyof T) => void;
  getValues: () => T;
  submitAndValidate: () => boolean;
  reset: () => void;
  registerFieldRef: (field: keyof T) => (el: HTMLInputElement | null) => void;
}

export function useForm<T extends object>(config: UseFormConfig<T>): UseFormResult<T> {
  const [values, setValues] = useState<T>(config.initialValues);
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [debouncedValues, setDebouncedValues] = useState<T>(config.initialValues);
  const fieldRefs = useRef<Partial<Record<keyof T, HTMLInputElement | null>>>({});
  const timers = useRef<Partial<Record<keyof T, number>>>({});
  const mountedRef = useRef(true);
  const valuesRef = useRef(values);
  const validateRef = useRef(config.validate);
  const initialValuesRef = useRef(config.initialValues);

  // Referencias sincronizadas en cada render: las acciones del form deben ser
  // estables aunque el objeto `config` se cree de nuevo en cada render.
  valuesRef.current = values;
  validateRef.current = config.validate;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      Object.values(timers.current).forEach((t) => {
        if (typeof t === 'number') window.clearTimeout(t);
      });
      timers.current = {};
    };
  }, []);

  const errorsNow = validateRef.current(values);
  const errorsDebounced = validateRef.current(debouncedValues);

  const getError = useCallback(
    (field: keyof T): string | undefined => {
      if (!touched[field] && !submitted) return undefined;
      if (touched[field] && !submitted) return errorsDebounced[field];
      return errorsNow[field];
    },
    [errorsDebounced, errorsNow, submitted, touched],
  );

  const scheduleDebounce = useCallback((field: keyof T, nextValues: T) => {
    const prev = timers.current[field];
    if (typeof prev === 'number') window.clearTimeout(prev);
    timers.current[field] = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setDebouncedValues((current) => ({ ...current, [field]: (nextValues as any)[field] }) as T);
    }, 300);
  }, []);

  const setField = useCallback(
    (field: keyof T, value: string) => {
      setValues((current) => {
        const next = { ...current, [field]: value } as T;
        if (touched[field] || submitted) {
          scheduleDebounce(field, next);
        } else {
          setDebouncedValues((d) => ({ ...d, [field]: value }) as T);
        }
        return next;
      });
    },
    [scheduleDebounce, submitted, touched],
  );

  const clearField = useCallback((field: keyof T) => {
    setValues((current) => ({ ...current, [field]: '' }) as T);
    setDebouncedValues((current) => ({ ...current, [field]: '' }) as T);
    setTouched((current) => ({ ...current, [field]: false }));
    setSubmitted(false);
  }, []);

  const handleBlur = useCallback(
    (field: keyof T) => {
      setTouched((current) => ({ ...current, [field]: true }));
      setValues((current) => {
        setDebouncedValues((d) => ({ ...d, [field]: (current as any)[field] }) as T);
        return current;
      });
    },
    [],
  );

  const registerFieldRef = useCallback(
    (field: keyof T) => (el: HTMLInputElement | null) => {
      fieldRefs.current[field] = el;
    },
    [],
  );

  const getValues = useCallback(() => valuesRef.current, []);

  const submitAndValidate = useCallback(() => {
    setSubmitted(true);
    const current = valuesRef.current;
    setDebouncedValues(current);
    const errs = validateRef.current(current);
    const keys = Object.keys(current as object) as (keyof T)[];
    const firstInvalid = keys.find((k) => Boolean((errs as any)[k]));
    if (firstInvalid) {
      const el = fieldRefs.current[firstInvalid];
      if (el) {
        window.setTimeout(() => {
          try {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch {
            // ignore
          }
          el.focus({ preventScroll: true });
        }, 0);
      }
    }
    return !firstInvalid;
  }, []);

  const reset = useCallback(() => {
    setValues(initialValuesRef.current);
    setDebouncedValues(initialValuesRef.current);
    setTouched({});
    setSubmitted(false);
  }, []);

  return {
    values,
    touched,
    getError,
    setField,
    clearField,
    handleBlur,
    getValues,
    submitAndValidate,
    reset,
    registerFieldRef,
  };
}
