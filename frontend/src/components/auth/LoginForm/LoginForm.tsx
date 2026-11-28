import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fadeUpItem, formShakeVariants, staggerContainer } from '../../../animations/variants';
import { LIMITS } from '../../../constants';
import { useLoginForm } from '../../../features/auth/hooks';
import type { SessionUser } from '../../../types';
import { Button } from '../../ui/Button';
import { Input, PasswordInput } from '../../ui/Input';
import { RecoveryRequestModal } from '../RecoveryRequestModal';

export interface LoginFormProps {
  onSuccess: (user: SessionUser) => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const reduce = useReducedMotion();
  const shakeControls = useAnimationControls();
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const { values, getError, setField, handleBlur, submitState, serverError, handleSubmit, registerFieldRef } =
    useLoginForm(onSuccess);

  useEffect(() => {
    if (serverError && !reduce) void shakeControls.start('shake');
  }, [serverError, reduce, shakeControls]);

  return (
    <motion.div variants={formShakeVariants} initial={false} animate={shakeControls}>
      <motion.form
        noValidate
        onSubmit={handleSubmit}
        variants={staggerContainer(0.06, reduce ? 0 : 0.08)}
        initial={reduce ? false : 'hidden'}
        animate="show"
        className="space-y-5"
      >
        <motion.div variants={fadeUpItem} className="space-y-1.5">
          <h1 className="text-[length:var(--font-size-h1)] font-semibold leading-[length:var(--line-height-h1)] tracking-tight text-text">Bienvenido de nuevo</h1>
          <p className="text-sm text-text-secondary">Inicia sesión para continuar con tu cuenta.</p>
        </motion.div>

        <motion.div variants={fadeUpItem} className="space-y-4">
          <Input
            ref={registerFieldRef('username')}
            name="username"
            label="Nombre de usuario"
            type="text"
            inputMode="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={values.username}
            onChange={(value) => setField('username', value)}
            onBlurField={() => handleBlur('username')}
            error={getError('username')}
            success={values.username.length > 0 && !getError('username')}
            maxLength={LIMITS.username.max}
          />
          <PasswordInput
            ref={registerFieldRef('password')}
            name="password"
            label="Contraseña"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={(value) => setField('password', value)}
            onBlurField={() => handleBlur('password')}
            error={getError('password')}
            success={values.password.length > 0 && !getError('password')}
          />
        </motion.div>

        <motion.div variants={fadeUpItem} className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => setRecoveryOpen(true)}
            aria-haspopup="dialog"
            className="text-sm font-medium text-text-secondary underline-offset-4 transition-colors duration-200 hover:text-text hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </motion.div>

        <AnimatePresence initial={false}>
          {serverError && (
            <motion.div
              key={serverError}
              variants={fadeUpItem}
              initial="hidden"
              animate="show"
              exit="hidden"
              role="alert"
              aria-live="assertive"
              className="flex items-center gap-2.5 rounded-lg border border-error/25 bg-error-soft px-3.5 py-2.5 text-sm text-error"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              <span>{serverError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div variants={fadeUpItem}>
          <Button type="submit" state={submitState} size="lg" fullWidth successLabel="¡Listo!">
            {submitState === 'loading' ? 'Iniciando sesión' : 'Iniciar sesión'}
          </Button>
        </motion.div>
      </motion.form>

      <RecoveryRequestModal open={recoveryOpen} onClose={() => setRecoveryOpen(false)} />
    </motion.div>
  );
}
