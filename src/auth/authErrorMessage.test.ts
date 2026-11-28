import { authErrorMessage } from './authErrorMessage';

describe('authErrorMessage', () => {
  it.each([
    ['Invalid login credentials', 'Correo o contraseña incorrectos'],
    ['User already registered', 'Ya existe una cuenta con ese correo'],
    ['Password should be at least 6 characters', 'La contraseña es muy débil, usa al menos 6 caracteres'],
    ['Email rate limit exceeded', 'Demasiados intentos, espera un momento e intenta de nuevo'],
    ['Failed to fetch', 'Sin conexión, revisa tu internet e intenta de nuevo'],
  ])('mapea "%s"', (msg, expected) => {
    expect(authErrorMessage(new Error(msg))).toBe(expected);
  });
  it('usa el fallback', () => {
    expect(authErrorMessage(new Error('boom'))).toBe('Ocurrió un error, intenta de nuevo');
    expect(authErrorMessage(null)).toBe('Ocurrió un error, intenta de nuevo');
  });
});
