import { fireEvent, render, screen } from '@testing-library/react-native';
import { ResolveDialog } from './ResolveDialog';

describe('ResolveDialog', () => {
  it('llama a onResolve con "adopted" al tocar "Fue adoptado"', async () => {
    const onResolve = jest.fn();
    await render(<ResolveDialog onResolve={onResolve} />);
    await fireEvent.press(screen.getByText('Fue adoptado'));
    expect(onResolve).toHaveBeenCalledWith('adopted');
  });
  it('ofrece las cuatro opciones', async () => {
    await render(<ResolveDialog onResolve={jest.fn()} />);
    for (const t of ['Volvió a casa gracias a Roquito', 'Volvió a casa por otro medio', 'Fue adoptado', 'Otro'])
      expect(screen.getByText(t)).toBeTruthy();
  });
});
