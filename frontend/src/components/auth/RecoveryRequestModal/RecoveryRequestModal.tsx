import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { fadeUpItem } from '../../../animations/variants';
import { LIMITS, RECOVERY_MESSAGES } from '../../../constants';
import { solicitarRecuperacion } from '../../../features/auth/services';
import { validateEmail } from '../../../features/auth/validators';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Modal } from '../../ui/Modal';

export interface RecoveryRequestModalProps {
  open: boolean;
  onClose: () => void;
}

type RequestState = 'idle' | 'loading' | 'sent';

export function RecoveryRequestModal({ open, onClose }: RecoveryRequestModalProps) {
  const reduce = useReducedMotion();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<RequestState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmail('');
    setState('idle');
    setError(null);
    setConfirmation(null);
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === 'loading') return;

    const validationError = validateEmail(email);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setState('loading');
    try {
      const mensaje = await solicitarRecuperacion(email);
      setConfirmation(mensaje);
      setState('sent');
    } catch {
      setError('No se pudo enviar el correo. Inténtalo de nuevo.');
      setState('idle');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={RECOVERY_MESSAGES.requestTitle}
      description={RECOVERY_MESSAGES.requestDescription}
      size="sm"
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === 'sent' ? (
          <motion.div
            key="sent"
            variants={fadeUpItem}
            initial={reduce ? false : 'hidden'}
            animate="show"
            className="space-y-5"
          >
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-success/25 bg-success-soft px-3.5 py-3 text-sm text-success"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{confirmation ?? RECOVERY_MESSAGES.sent}</span>
            </div>
            <p className="text-xs leading-relaxed text-text-muted">
              Revisa también la carpeta de spam. El enlace vence en 30 minutos y solo se puede usar una vez.
            </p>
            <Button type="button" fullWidth onClick={onClose}>
              Entendido
            </Button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
            variants={fadeUpItem}
            initial={reduce ? false : 'hidden'}
            animate="show"
            className="space-y-4"
          >
            <Input
              name="recovery-email"
              label="Correo electrónico"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(value) => {
                setEmail(value);
                if (error) setError(null);
              }}
              error={error}
              maxLength={LIMITS.email.max}
              showCounter="focus"
            />
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-button px-5 text-sm font-medium text-text-secondary transition-colors duration-200 hover:bg-surface-soft hover:text-text"
              >
                Cancelar
              </button>
              <Button type="submit" state={state === 'loading' ? 'loading' : 'idle'} successLabel="Enviado">
                {state === 'loading' ? 'Enviando' : 'Enviar enlace'}
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Modal>
  );
}
