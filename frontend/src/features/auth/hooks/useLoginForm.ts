import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { signIn } from '../services';
import type { LoginValues, SubmitState } from '../types';
import type { SessionUser } from '../../../types';
import { validateLogin } from '../validators';
import { useForm } from './useForm';

export interface UseLoginFormResult {
  values: LoginValues;
  getError: (field: keyof LoginValues) => string | undefined;
  setField: (field: keyof LoginValues, value: string) => void;
  handleBlur: (field: keyof LoginValues) => void;
  submitState: SubmitState;
  serverError: string | null;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  registerFieldRef: (field: keyof LoginValues) => (el: HTMLInputElement | null) => void;
}

const INITIAL_VALUES: LoginValues = { username: '', password: '' };
const SUCCESS_DELAY = 320;

export function useLoginForm(onSuccess?: (user: SessionUser) => void): UseLoginFormResult {
  const form = useForm<LoginValues>({ initialValues: INITIAL_VALUES, validate: validateLogin });
  const { submitAndValidate, clearField, getValues, registerFieldRef: registerFormFieldRef } = form;
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [serverError, setServerError] = useState<string | null>(null);

  const submitStateRef = useRef<SubmitState>('idle');
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const successTimerRef = useRef<number | undefined>(undefined);
  const onSuccessRef = useRef(onSuccess);
  const usernameRef = useRef<HTMLInputElement | null>(null);

  onSuccessRef.current = onSuccess;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (successTimerRef.current !== undefined) {
        window.clearTimeout(successTimerRef.current);
        successTimerRef.current = undefined;
      }
    };
  }, []);

  const registerFieldRef = useCallback(
    (field: keyof LoginValues) => (el: HTMLInputElement | null) => {
      registerFormFieldRef(field)(el);
      if (field === 'username') usernameRef.current = el;
    },
    [registerFormFieldRef],
  );

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (inFlightRef.current || submitStateRef.current === 'success') return;
      if (!submitAndValidate()) return;

      inFlightRef.current = true;
      submitStateRef.current = 'loading';
      setSubmitState('loading');
      setServerError(null);

      const { username, password } = getValues();
      void signIn({ username, password }).then((result) => {
        if (!mountedRef.current) return;
        inFlightRef.current = false;

        if (!result.ok) {
          submitStateRef.current = 'idle';
          setSubmitState('idle');
          clearField('password');
          setServerError(result.error);
          usernameRef.current?.focus({ preventScroll: true });
          return;
        }

        submitStateRef.current = 'success';
        setSubmitState('success');
        successTimerRef.current = window.setTimeout(() => {
          successTimerRef.current = undefined;
          onSuccessRef.current?.(result.user);
        }, SUCCESS_DELAY);
      });
    },
    [clearField, getValues, submitAndValidate],
  );

  return { ...form, registerFieldRef, submitState, serverError, handleSubmit };
}
