import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fadeUpItem, formShakeVariants, staggerContainer } from '../../../animations/variants';
import { LIMITS } from '../../../constants';
import { mensajeBannerDeServidor, useLoginForm } from '../../../features/auth/hooks';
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
  const errorUsuario = getError('username');
  const errorContrasena = getError('password');
  const banner = mensajeBannerDeServidor(serverError, [errorUsuario, errorContrasena]);

  useEffect(() => {
    if (banner && !reduce) void shakeControls.start('shake');
  }, [banner, reduce, shakeControls]);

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
            autoCorrect="off"
            spellCheck={false}
            required
            value={values.username}
            onChange={(value) => setField('username', value)}
            onBlurField={() => handleBlur('username')}
            error={errorUsuario}
            success={values.username.length > 0 && !errorUsuario}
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
            error={errorContrasena}
            success={values.password.length > 0 && !errorContrasena}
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
          {banner && (
            <motion.div
              key={banner}
              variants={fadeUpItem}
              initial="hidden"
              animate="show"
              exit="hidden"
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-error bg-error-soft px-4 py-3 text-sm text-error"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
              <span>{banner}</span>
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
