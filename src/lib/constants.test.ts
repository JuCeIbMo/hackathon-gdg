import * as C from './constants';

test('constantes de la spec', () => {
  expect(C.MATCH_THRESHOLD).toBe(70);
  expect(C.SEARCH_RESULTS).toBe(3);
  expect(C.ALERT_RADII).toEqual([1, 3, 5]);
  expect(C.DEFAULT_ALERT_RADIUS).toBe(3);
  expect(C.MAX_PHOTOS).toBe(4);
  expect(C.PHOTO_MAX_SIDE).toBe(1280);
});
