import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fadeUpItem, staggerContainer } from '../../animations/variants';
import { AnimatedBackground } from '../../components/background/AnimatedBackground';
import { PasswordStrength } from '../../components/auth/PasswordStrength';
import { Button } from '../../components/ui/Button';
import { BrandMark } from '../../components/ui/BrandMark';
import { PasswordInput } from '../../components/ui/Input';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { AUTH_ERROR_MESSAGES, RECOVERY_MESSAGES, ROUTES } from '../../constants';
import { ApiError } from '../../features/auth/services/apiClient';
import {
  restablecerClave,
  verificarTokenRecuperacion,
} from '../../features/auth/services';
import { validatePassword } from '../../features/auth/validators';
import { useSessionStore } from '../../store';

type RecoveryStatus = 'verifying' | 'invalid' | 'ready' | 'saving' | 'done';

interface FieldErrorsState {
  password?: string;
  confirmPassword?: string;
  general?: string;
}

export function RecoveryPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const reduce = useReducedMotion();
  const clearLocalSession = useSessionStore((state) => state.clearLocalSession);

  const [status, setStatus] = useState<RecoveryStatus>('verifying');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrorsState>({});

  useEffect(() => {
    let active = true;
    setStatus('verifying');
    setErrors({});

    if (!token) {
      setStatus('invalid');
      return () => {
        active = false;
      };
    }

    void verificarTokenRecuperacion(token).then((valida) => {
      if (active) setStatus(valida ? 'ready' : 'invalid');
    });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status !== 'ready') return;

    const passwordError = validatePassword(password);
    const confirmError =
      confirmPassword.length === 0
        ? AUTH_ERROR_MESSAGES.requiredConfirmPassword
        : confirmPassword !== password
          ? AUTH_ERROR_MESSAGES.passwordMismatch
          : undefined;

    if (passwordError || confirmError) {
      setErrors({ password: passwordError, confirmPassword: confirmError });
      return;
    }

    setErrors({});
    setStatus('saving');
    try {
      await restablecerClave(token, password);
      clearLocalSession();
      setStatus('done');
    } catch (error) {
      const message =
        error instanceof ApiError && error.message ? error.message : RECOVERY_MESSAGES.invalidLink;
      setErrors({ general: message });
      setStatus('ready');
    }
  };

  return (
    <div className="min-h-dvh bg-bg font-sans text-text">
      <div className="page-gradient pointer-events-none fixed inset-0" aria-hidden />
      <ThemeToggle className="fixed right-5 top-5 z-50" />
      <main className="relative mx-auto grid min-h-dvh max-w-[1600px] grid-cols-1 lg:grid-cols-2">
        <section className="flex items-center justify-center px-4 py-20 sm:px-10 lg:px-14">
          <motion.div
            variants={staggerContainer(0.06, reduce ? 0 : 0.08)}
            initial={reduce ? false : 'hidden'}
            animate="show"
            className="glass-card relative w-full max-w-[440px] overflow-hidden p-6 sm:p-8 lg:p-9"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-border-strong to-transparent"
            />
            <div className="grain pointer-events-none absolute inset-0" aria-hidden />
            <motion.div variants={fadeUpItem} className="relative">
              <BrandMark />
            </motion.div>

            <div className="relative mt-8">
              <AnimatePresence mode="wait" initial={false}>
                {status === 'verifying' && (
                  <motion.div
                    key="verifying"
                    variants={fadeUpItem}
                    initial="hidden"
                    animate="show"
                    exit="hidden"
                    role="status"
                    className="space-y-3 text-sm text-text-secondary"
                  >
                    <h1 className="text-[length:var(--font-size-h1)] font-semibold leading-[length:var(--line-height-h1)] tracking-tight text-text">Verificando enlace…</h1>
                    <p>Comprobamos que el enlace siga siendo válido.</p>
                  </motion.div>
                )}

                {status === 'invalid' && (
                  <motion.div
                    key="invalid"
                    variants={fadeUpItem}
                    initial="hidden"
                    animate="show"
                    exit="hidden"
                    className="space-y-5"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-error/25 bg-error-soft text-error">
                      <AlertCircle className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="space-y-2">
                      <h1 className="text-[length:var(--font-size-h1)] font-semibold leading-[length:var(--line-height-h1)] tracking-tight text-text">Enlace no válido</h1>
                      <p className="text-sm leading-relaxed text-text-secondary">
                        {RECOVERY_MESSAGES.invalidLink} {RECOVERY_MESSAGES.invalidHint}
                      </p>
                    </div>
                    <Link
                      to={ROUTES.login}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-button bg-accent px-5 text-sm font-medium text-accent-text transition-colors duration-200 hover:bg-accent-hover"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden />
                      Volver al inicio de sesión
                    </Link>
                  </motion.div>
                )}

                {status === 'done' && (
                  <motion.div
                    key="done"
                    variants={fadeUpItem}
                    initial="hidden"
                    animate="show"
                    exit="hidden"
                    className="space-y-5"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-success/25 bg-success-soft text-success">
                      <CheckCircle2 className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="space-y-2">
                      <h1 className="text-[length:var(--font-size-h1)] font-semibold leading-[length:var(--line-height-h1)] tracking-tight text-text">Contraseña actualizada</h1>
                      <p className="text-sm leading-relaxed text-text-secondary">{RECOVERY_MESSAGES.passwordUpdated}</p>
                    </div>
                    <Link
                      to={ROUTES.login}
                      className="inline-flex h-11 items-center justify-center rounded-button bg-accent px-5 text-sm font-medium text-accent-text transition-colors duration-200 hover:bg-accent-hover"
                    >
                      Ir a iniciar sesión
                    </Link>
                  </motion.div>
                )}

                {status === 'ready' || status === 'saving' ? (
                  <motion.form
                    key="form"
                    onSubmit={(event) => void handleSubmit(event)}
                    noValidate
                    variants={fadeUpItem}
                    initial="hidden"
                    animate="show"
                    exit="hidden"
                    className="space-y-5"
                  >
                    <div className="space-y-1.5">
                      <h1 className="text-[length:var(--font-size-h1)] font-semibold leading-[length:var(--line-height-h1)] tracking-tight text-text">
                        {RECOVERY_MESSAGES.resetTitle}
                      </h1>
                      <p className="text-sm text-text-secondary">{RECOVERY_MESSAGES.resetDescription}</p>
                    </div>

                    <div className="space-y-4">
                      <PasswordInput
                        name="new-password"
                        label="Nueva contraseña"
                        autoComplete="new-password"
                        autoCapitalize="none"
                        value={password}
                        error={errors.password}
                        onChange={(value) => {
                          setPassword(value);
                          if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                        }}
                      />
                      <PasswordStrength password={password} />
                      <PasswordInput
                        name="confirm-new-password"
                        label="Confirma la contraseña"
                        autoComplete="new-password"
                        autoCapitalize="none"
                        value={confirmPassword}
                        error={errors.confirmPassword}
                        onChange={(value) => {
                          setConfirmPassword(value);
                          if (errors.confirmPassword) {
                            setErrors((current) => ({ ...current, confirmPassword: undefined }));
                          }
                        }}
                      />
                    </div>

                    <AnimatePresence initial={false}>
                      {errors.general && (
                        <motion.div
                          key={errors.general}
                          variants={fadeUpItem}
                          initial="hidden"
                          animate="show"
                          exit="hidden"
                          role="alert"
                          aria-live="assertive"
                          className="flex items-center gap-2.5 rounded-lg border border-error/25 bg-error-soft px-3.5 py-2.5 text-sm text-error"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
                          <span>{errors.general}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <Button
                      type="submit"
                      state={status === 'saving' ? 'loading' : 'idle'}
                      size="lg"
                      fullWidth
                      successLabel="Contraseña guardada"
                    >
                      {status === 'saving' ? 'Guardando contraseña' : 'Guardar contraseña'}
                    </Button>
                  </motion.form>
                ) : null}
              </AnimatePresence>
            </div>
          </motion.div>
        </section>

        <section className="relative hidden min-h-dvh overflow-hidden border-l border-border lg:block" aria-hidden>
          <AnimatedBackground>
            <div className="flex h-full flex-col justify-between p-10 xl:p-14">
              <BrandMark />
              <div className="mx-auto w-full max-w-md py-8">
                <h2 className="max-w-xl text-balance text-4xl font-light leading-[1.15] tracking-tight text-text xl:text-5xl">
                  Un nuevo comienzo,
                  <br />
                  <span className="font-semibold">con seguridad.</span>
                </h2>
                <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-text-secondary">
                  Elige una contraseña fuerte para proteger tu cuenta y la información de tu equipo.
                </p>
              </div>
              <p className="text-xs text-text-muted">© {new Date().getFullYear()} Onyx.</p>
            </div>
          </AnimatedBackground>
        </section>
      </main>
    </div>
  );
}
