import { assertEquals } from 'jsr:@std/assert@1';
import { formatDistance } from './geo.ts';

Deno.test('formatDistance en metros redondeado a 100 m con mínimo 100 m', () => {
  assertEquals(formatDistance(0.83), '800 m');
  assertEquals(formatDistance(0.04), '100 m');
});
Deno.test('formatDistance en km con una decimal y coma', () => {
  assertEquals(formatDistance(2.34), '2,3 km');
});
Deno.test('formatDistance no muestra 1000 m al redondear 0.95 km', () => {
  assertEquals(formatDistance(0.95), '1,0 km');
});
