import { useCallback, useEffect, useRef } from 'react';
import { usePageVisibility } from './usePageVisibility';

export interface UsePollingOptions {
  /** Milisegundos entre consultas. El worker del backend corre cada 5 s. */
  intervalMs?: number;
  enabled?: boolean;
  /** Consultar al montar, además de en cada intervalo. */
  immediate?: boolean;
  onError?: (error: unknown) => void;
}

export interface UsePollingResult {
  refresh: () => Promise<void>;
  /** La pestaña está oculta: conviene mostrar el último dato sin recargar. */
  pausado: boolean;
}

// Sondeo genérico para la outbox. Usa una referencia al callback para no
// reiniciar el temporizador en cada render, y evita solapar consultas cuando
// el servidor tarda más que el intervalo.
export function usePolling(
  callback: () => void | Promise<void>,
  {
    intervalMs = 8000,
    enabled = true,
    immediate = true,
    onError,
  }: UsePollingOptions = {},
): UsePollingResult {
  const callbackRef = useRef(callback);
  const errorRef = useRef(onError);
  const enCursoRef = useRef(false);
  const visible = usePageVisibility();

  useEffect(() => {
    callbackRef.current = callback;
    errorRef.current = onError;
  }, [callback, onError]);

  const refresh = useCallback(async () => {
    if (enCursoRef.current) return;
    enCursoRef.current = true;
    try {
      await callbackRef.current();
    } catch (error) {
      errorRef.current?.(error);
    } finally {
      enCursoRef.current = false;
    }
  }, []);

  useEffect(() => {
    const activo = enabled && visible;
    if (!activo) return;
    if (immediate) void refresh();
    const timer = window.setInterval(() => void refresh(), intervalMs);
    return () => window.clearInterval(timer);
  }, [enabled, visible, immediate, intervalMs, refresh]);

  return { refresh, pausado: !visible };
}
