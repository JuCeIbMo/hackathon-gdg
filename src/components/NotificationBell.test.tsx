import { act, render, screen } from '@testing-library/react-native';
import { NotificationBell } from './NotificationBell';
import type { AppNotification } from '@/types';

const mockList = jest.fn();
let insertCb: ((n: AppNotification) => void) | null = null;
jest.mock('@/api/notifications', () => ({
  listNotifications: () => mockList(),
  subscribeNotifications: (_uid: string, cb: (n: AppNotification) => void) => {
    insertCb = cb;
    return () => {};
  },
}));
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'u1' } } }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mk = (id: string, read: string | null = null): AppNotification => ({
  id, user_id: 'u1', type: 'match', title: 't', body: null, pet_id: null, match_id: null,
  read_at: read, created_at: new Date().toISOString(),
});

describe('NotificationBell', () => {
  it('muestra 2 sin leer y pasa a 3 al recibir un insert', async () => {
    mockList.mockResolvedValue([mk('a'), mk('b'), mk('c', new Date().toISOString())]);
    await render(<NotificationBell />);
    expect(await screen.findByText('2')).toBeTruthy();
    await act(async () => insertCb!(mk('d')));
    expect(await screen.findByText('3')).toBeTruthy();
  });
});
