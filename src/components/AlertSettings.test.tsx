import { fireEvent, render, screen } from '@testing-library/react-native';
import { AlertSettings } from './AlertSettings';
import { updateMyProfile } from '@/api/profile';
import type { Profile } from '@/types';

jest.mock('@/api/profile', () => ({ updateMyProfile: jest.fn().mockResolvedValue({}) }));
jest.mock('@/lib/location', () => ({ getCurrentLatLng: jest.fn() }));

const profile = {
  id: 'u1', name: 'A', email: null, phone: null, city: null, verification_status: 'verified',
  home_lat: null, home_lng: null, alerts_enabled: true, alert_radius_km: 3, created_at: '',
} as Profile;

describe('AlertSettings', () => {
  it('elegir 5 km guarda alert_radius_km: 5', async () => {
    await render(<AlertSettings profile={profile} />);
    await fireEvent.press(screen.getByText('5 km'));
    expect(updateMyProfile).toHaveBeenCalledWith({ alert_radius_km: 5 });
  });
  it('el interruptor guarda alerts_enabled', async () => {
    await render(<AlertSettings profile={profile} />);
    await fireEvent(screen.getByLabelText('Alertas de mascotas perdidas cerca de mí'), 'valueChange', false);
    expect(updateMyProfile).toHaveBeenCalledWith({ alerts_enabled: false });
  });
});
