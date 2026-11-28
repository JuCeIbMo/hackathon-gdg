import { timeAgo } from './time';

const now = new Date('2026-11-28T12:00:00Z');

test('timeAgo en español según la antigüedad', () => {
  expect(timeAgo('2026-11-28T10:00:00Z', now)).toBe('hace 2 h');
  expect(timeAgo('2026-11-28T11:55:00Z', now)).toBe('hace 5 min');
  expect(timeAgo('2026-11-28T11:59:30Z', now)).toBe('hace un momento');
  expect(timeAgo('2026-11-25T12:00:00Z', now)).toBe('hace 3 días');
});

test('timeAgo usa singular para 1 día', () => {
  expect(timeAgo('2026-11-27T12:00:00Z', now)).toBe('hace 1 día');
});
