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

/** El banner de servidor nunca convive con un error de validación de campo. */
export function mensajeBannerDeServidor(
  serverError: string | null,
  erroresDeCampo: Array<string | undefined>,
): string | null {
  return erroresDeCampo.some(Boolean) ? null : serverError;
}

export function useLoginForm(onSuccess?: (user: SessionUser) => void): UseLoginFormResult {
  const form = useForm<LoginValues>({ initialValues: INITIAL_VALUES, validate: validateLogin });
  const { submitAndValidate, getValues, setField: setFormField, registerFieldRef: registerFormFieldRef } = form;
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

  // Editar cualquier campo descarta el último error del servidor: ese mensaje
  // describe el intento anterior, no el contenido actual del formulario.
  const setField = useCallback(
    (field: keyof LoginValues, value: string) => {
      setServerError(null);
      setFormField(field, value);
    },
    [setFormField],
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
          setServerError(result.error);
          // No se limpia la contraseña: limpiarla dispararía el blur del campo
          // y aparecería "Introduce tu contraseña." junto al error del servidor.
          usernameRef.current?.focus({ preventScroll: true });
          usernameRef.current?.select();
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
    [getValues, submitAndValidate],
  );

  return { ...form, setField, registerFieldRef, submitState, serverError, handleSubmit };
}
