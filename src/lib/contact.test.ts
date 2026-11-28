import { normalizeBoPhone, whatsappUrl, petContactMessage, mapsUrl } from './contact';

test('normalizeBoPhone normaliza móviles bolivianos', () => {
  expect(normalizeBoPhone('71234567')).toBe('59171234567');
  expect(normalizeBoPhone('+591 712 34 567')).toBe('59171234567');
  expect(normalizeBoPhone('591-61234567')).toBe('59161234567');
});

test('normalizeBoPhone rechaza fijos y números no válidos', () => {
  expect(normalizeBoPhone('4664455')).toBeNull();
  expect(normalizeBoPhone('81234567')).toBeNull();
});

test('whatsappUrl construye el enlace wa.me', () => {
  expect(whatsappUrl('7123 4567', 'Hola Luna')).toBe('https://wa.me/59171234567?text=Hola%20Luna');
  expect(whatsappUrl('123', 'x')).toBeNull();
});

test('petContactMessage incluye el nombre de la mascota', () => {
  expect(petContactMessage('Luna')).toBe('Hola, vi la publicación de Luna en Roquito 🐾');
});

test('mapsUrl construye el enlace de Google Maps', () => {
  expect(mapsUrl(-21.5355, -64.7296)).toBe(
    'https://www.google.com/maps/search/?api=1&query=-21.5355,-64.7296',
  );
});
