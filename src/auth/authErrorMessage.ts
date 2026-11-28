const FALLBACK = 'Ocurrió un error, intenta de nuevo';

export function authErrorMessage(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  const m = raw.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Ya existe una cuenta con ese correo';
  if (m.includes('password') && (m.includes('at least') || m.includes('weak') || m.includes('short')))
    return 'La contraseña es muy débil, usa al menos 6 caracteres';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Demasiados intentos, espera un momento e intenta de nuevo';
  if (m.includes('network') || m.includes('failed to fetch') || m.includes('fetch failed'))
    return 'Sin conexión, revisa tu internet e intenta de nuevo';
  if (m.includes('email not confirmed')) return 'Confirma tu correo antes de entrar';
  return FALLBACK;
}
