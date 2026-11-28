import React from 'react';
import { Text } from 'react-native';
import { render, screen, waitFor, act } from '@testing-library/react-native';
import { AuthProvider, useAuth, requireAuth } from './AuthProvider';
import { supabase } from '@/api/supabase';
import { getMyProfile } from '@/api/profile';

let authCb: (event: string, session: any) => void = () => {};

jest.mock('@/api/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: jest.fn((cb: any) => {
        authCb = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      }),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signInWithOAuth: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));
jest.mock('@/api/profile', () => ({
  getMyProfile: jest.fn().mockResolvedValue({ id: 'u1', name: 'Ana' }),
}));

function Probe() {
  const { session, loading, profile } = useAuth();
  return (
    <Text testID="out">
      {`${session ? 'in' : 'out'}|${loading ? 'loading' : 'ready'}|${profile?.name ?? ''}`}
    </Text>
  );
}

describe('AuthProvider', () => {
  it("arranca con session null y loading true", async () => {
    (supabase.auth.getSession as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    await render(<AuthProvider><Probe /></AuthProvider>);
    expect(screen.getByTestId('out').props.children).toBe('out|loading|');
  });

  it('tras SIGNED_IN guarda la sesión y carga el perfil', async () => {
    await render(<AuthProvider><Probe /></AuthProvider>);
    await act(async () => {
      authCb('SIGNED_IN', { user: { id: 'u1' } });
    });
    await waitFor(() =>
      expect(screen.getByTestId('out').props.children).toBe('in|ready|Ana'),
    );
    expect(getMyProfile).toHaveBeenCalled();
  });
});

describe('requireAuth', () => {
  it('sin sesión redirige a login con next y devuelve false', () => {
    const router = { push: jest.fn() } as any;
    expect(requireAuth(router, null, '/create-pet')).toBe(false);
    expect(router.push).toHaveBeenCalledWith('/login?next=%2Fcreate-pet');
  });
  it('con sesión devuelve true', () => {
    const router = { push: jest.fn() } as any;
    expect(requireAuth(router, { user: {} } as any, '/x')).toBe(true);
    expect(router.push).not.toHaveBeenCalled();
  });
});
