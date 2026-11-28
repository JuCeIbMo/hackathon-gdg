import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';

const PHOTO = path.join(__dirname, 'fixtures', 'roquito.jpg');
const PASSWORD = 'roquito123';
// El Molino, Tarija: dueña y vecino a ~0.6 km.
const OWNER_GEO = { latitude: -21.535, longitude: -64.731 };
const NEIGHBOR_GEO = { latitude: -21.5395, longitude: -64.7325 };

async function newUser(browser: Browser, geo: { latitude: number; longitude: number }, waUrls: string[] = []) {
  const context = await browser.newContext({
    geolocation: geo,
    permissions: ['geolocation'],
    viewport: { width: 420, height: 900 },
  });
  // wa.me no debe salir a internet: se registra la URL y se responde vacío.
  await context.route(/^https:\/\/wa\.me\//, (route) => {
    waUrls.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>wa.me</body></html>' });
  });
  const page = await context.newPage();
  return { context, page };
}

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByPlaceholder('Correo electrónico').fill(email);
  await page.getByPlaceholder('Contraseña (mínimo 6 caracteres)').fill(PASSWORD);
  await page.getByText('Entrar', { exact: true }).last().click();
  await expect(page.getByPlaceholder('Correo electrónico')).toBeHidden();
}

async function pickPhoto(page: Page, buttonText: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByText(buttonText, { exact: true }).click();
  await (await chooser).setFiles(PHOTO);
}

// Ninguna pantalla debe mostrar errores crudos ni texto en inglés de la app.
async function expectClean(page: Page) {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/\b(undefined|NaN|null|Uncaught|Unhandled|Failed to|Something went wrong|TypeError|Network request failed)\b|\[object Object\]/);
}

test('guion de reencuentro: pierdo, aviso vecinal, avistamiento, match y vuelve a casa', async ({ browser }) => {
  const waUrls: string[] = [];
  const owner = await newUser(browser, OWNER_GEO);
  const neighbor = await newUser(browser, NEIGHBOR_GEO, waUrls);
  const consoleErrors: string[] = [];
  for (const p of [owner.page, neighbor.page]) {
    p.on('pageerror', (e) => consoleErrors.push(e.message));
  }

  // El vecino entra primero para tener la campana en vivo (realtime) antes de la publicación.
  await login(neighbor.page, 'vecino@roquito.dev');
  await expect(neighbor.page.getByLabel('Notificaciones')).toBeVisible();

  // 1. La dueña publica a Roquito.
  await login(owner.page, 'duena@roquito.dev');
  await owner.page.goto('/create-pet');
  await pickPhoto(owner.page, 'Galería');
  await expect(owner.page.getByText('✨ sugerido por IA').first()).toBeVisible();
  await owner.page.getByPlaceholder('Ej. Luna (o un nombre provisional)').fill('Roquito');
  await owner.page.getByText('Perdida', { exact: true }).click();
  await owner.page.getByText('Obtener coordenadas GPS actuales').click();
  await expect(owner.page.getByText(/-21\.5350/)).toBeVisible();
  const desc = owner.page.getByPlaceholder(/Color, señas particulares/);
  if (!(await desc.inputValue())) await desc.fill('Perro mediano, se perdió cerca de la plazuela');
  const zone = owner.page.getByPlaceholder('Ej. El Molino, cerca de la plazuela');
  if (!(await zone.inputValue())) await zone.fill('El Molino');
  await owner.page.getByText('Publicar', { exact: true }).click();
  await expect(owner.page).toHaveURL(/\/pet\/[0-9a-f-]{36}/);
  await expect(owner.page.getByText('Roquito').first()).toBeVisible();
  const petUrl = owner.page.url();
  await expectClean(owner.page);

  // 2. Al vecino le llega la alerta sin recargar.
  await expect(neighbor.page.getByLabel(/^Notificaciones, \d+ sin leer/)).toBeVisible();
  await neighbor.page.getByLabel(/^Notificaciones/).click();
  await expect(neighbor.page.getByText(/🚨 Se perdió Roquito/)).toBeVisible();
  await expectClean(neighbor.page);

  // 3. El vecino reporta un avistamiento.
  await neighbor.page.goto(petUrl);
  await neighbor.page.getByText('Lo vi aquí', { exact: true }).first().click();
  await neighbor.page.getByText('Usar mi ubicación').click();
  await expect(neighbor.page.getByText(/Marcado:/)).toBeVisible();
  await neighbor.page.getByText('Enviar aviso', { exact: true }).click();
  await expect(neighbor.page.getByText('Enviar aviso', { exact: true })).toBeHidden();
  await owner.page.goto('/notifications');
  await expect(owner.page.getByText('Alguien vio a Roquito')).toBeVisible();
  await expectClean(owner.page);

  // 4. El vecino busca con IA y contacta a la dueña.
  await neighbor.page.goto('/ai-match');
  await pickPhoto(neighbor.page, 'Elegir de galería');
  await expect(neighbor.page.getByText('93%')).toBeVisible();
  await expectClean(neighbor.page);
  await neighbor.page.getByText('Contactar al dueño', { exact: true }).click();
  await expect(neighbor.page).toHaveURL(/\/match\//);
  await expect(neighbor.page.getByText('Posible coincidencia', { exact: true })).toBeVisible();
  await expectClean(neighbor.page);
  await expect.poll(() => waUrls[0] ?? '').toMatch(/^https:\/\/wa\.me\/591/);

  // 5. La dueña recibe el aviso, confirma y marca el reencuentro.
  await owner.page.goto('/notifications');
  await expect(owner.page.getByText('¡Encontraron a Roquito!')).toBeVisible();
  await owner.page.getByText('¡Encontraron a Roquito!').click();
  await expect(owner.page).toHaveURL(/\/match\//);
  await expectClean(owner.page);
  await owner.page.getByText('¡Es mi mascota!', { exact: true }).click();
  await owner.page.getByText('Volvió a casa gracias a Roquito').click();
  await owner.page.goto(petUrl);
  await expect(owner.page.getByText('¡Volvió a casa!')).toBeVisible();
  await expectClean(owner.page);

  expect(consoleErrors).toEqual([]);
  await owner.context.close();
  await neighbor.context.close();
});
