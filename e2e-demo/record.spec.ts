// Graba la demo en clips (uno por paso). Uso: npx playwright test -c playwright.record.config.ts
// Los videos quedan en demo-assets/clips/NN-nombre.webm
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

const PHOTO = path.join(__dirname, '..', 'e2e', 'fixtures', 'roquito.jpg');
const OUT = path.join(__dirname, '..', 'demo-assets', 'clips');
const TMP = path.join(OUT, '.tmp');
const VIEW = { width: 430, height: 900 };
const OWNER_GEO = { latitude: -21.535, longitude: -64.731 };
const NEIGHBOR_GEO = { latitude: -21.5395, longitude: -64.7325 };
const pause = (p: Page, ms = 1500) => p.waitForTimeout(ms);

const state: Record<string, string> = {};
const auth = { owner: path.join(TMP, 'owner.json'), neighbor: path.join(TMP, 'neighbor.json') };

test.describe.configure({ mode: 'serial' });

async function saveLogin(browser: Browser, email: string, file: string) {
  const ctx = await browser.newContext({ viewport: VIEW });
  const page = await ctx.newPage();
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill('roquito123');
  await page.getByText('Entrar', { exact: true }).last().click();
  await expect(page.getByLabel('Correo electrónico')).toBeHidden();
  await ctx.storageState({ path: file });
  await ctx.close();
}

async function clip(browser: Browser, name: string, who: 'owner' | 'neighbor' | null, run: (p: Page, c: BrowserContext) => Promise<void>) {
  const ctx = await browser.newContext({
    viewport: VIEW,
    geolocation: who === 'neighbor' ? NEIGHBOR_GEO : OWNER_GEO,
    permissions: ['geolocation'],
    storageState: who ? auth[who] : undefined,
    recordVideo: { dir: TMP, size: VIEW },
  });
  await ctx.route(/^https:\/\/wa\.me\//, (r) =>
    r.fulfill({ status: 200, contentType: 'text/html', body: '<h2 style="font-family:sans-serif;padding:40px">Abriendo WhatsApp…</h2>' }));
  const page = await ctx.newPage();
  await run(page, ctx);
  await pause(page, 2000);
  const video = page.video();
  await ctx.close();
  if (video) fs.renameSync(await video.path(), path.join(OUT, `${name}.webm`));
}

async function pickPhoto(page: Page, buttonText: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByText(buttonText, { exact: true }).click();
  await (await chooser).setFiles(PHOTO);
}

test.beforeAll(async ({ browser }) => {
  fs.mkdirSync(TMP, { recursive: true });
  await saveLogin(browser, 'duena@roquito.dev', auth.owner);
  await saveLogin(browser, 'vecino@roquito.dev', auth.neighbor);
});

test('01 visitante explora', async ({ browser }) => {
  await clip(browser, '01-visitante-explora-inicio-y-mapa', null, async (p) => {
    await p.goto('/');
    await pause(p, 3000);
    await p.mouse.wheel(0, 700);
    await pause(p);
    await p.mouse.wheel(0, -700);
    await p.getByText('Filtros', { exact: true }).first().click();
    await pause(p, 2000);
    await p.keyboard.press('Escape');
    await p.goto('/map');
    await pause(p, 4000);
  });
});

test('02 dueña publica con IA', async ({ browser }) => {
  await clip(browser, '02-duena-publica-perro-perdido-con-ia', 'owner', async (p) => {
    await p.goto('/create-pet');
    await pause(p);
    await pickPhoto(p, 'Galería');
    await expect(p.getByText('✨ sugerido por IA').first()).toBeVisible({ timeout: 40_000 });
    await pause(p, 2500);
    await p.getByPlaceholder('Ej. Luna (o un nombre provisional)').fill('Roquito');
    await p.getByText('Perdida', { exact: true }).click();
    await p.getByText('Obtener coordenadas GPS actuales').click();
    await expect(p.getByText(/-21\.5350/)).toBeVisible();
    const desc = p.getByPlaceholder(/Color, señas particulares/);
    if (!(await desc.inputValue())) await desc.fill('Perro mediano, se perdió cerca de la plazuela');
    const zone = p.getByPlaceholder('Ej. El Molino, cerca de la plazuela');
    if (!(await zone.inputValue())) await zone.fill('El Molino');
    await pause(p);
    await p.getByText('Publicar', { exact: true }).click();
    await expect(p).toHaveURL(/\/pet\/[0-9a-f-]{36}/, { timeout: 40_000 });
    state.petUrl = new URL(p.url()).pathname;
    await pause(p, 3500);
  });
});

test('03 vecino recibe alerta', async ({ browser }) => {
  await clip(browser, '03-vecino-recibe-alerta-de-perro-perdido-cerca', 'neighbor', async (p) => {
    await p.goto('/');
    await expect(p.getByLabel(/^Notificaciones, \d+ sin leer/)).toBeVisible({ timeout: 40_000 });
    await pause(p, 2000);
    await p.getByLabel(/^Notificaciones/).click();
    await expect(p.getByText(/🚨 Se perdió Roquito/)).toBeVisible();
    await pause(p, 2500);
    await p.getByText(/🚨 Se perdió Roquito/).first().click();
    await pause(p, 3000);
  });
});

test('04 vecino reporta avistamiento', async ({ browser }) => {
  await clip(browser, '04-vecino-reporta-avistamiento-lo-vi-aqui', 'neighbor', async (p) => {
    await p.goto(state.petUrl);
    await pause(p, 2000);
    await p.getByText('Lo vi aquí', { exact: true }).first().click();
    await pause(p);
    await p.getByText('Usar mi ubicación').click();
    await expect(p.getByText(/Marcado:/)).toBeVisible();
    await pause(p);
    await p.getByText('Enviar aviso', { exact: true }).click();
    await expect(p.getByText('Enviar aviso', { exact: true })).toBeHidden();
    await pause(p, 3000);
  });
});

test('05 vecino busca con IA', async ({ browser }) => {
  await clip(browser, '05-vecino-busca-con-ia-y-contacta-a-la-duena', 'neighbor', async (p) => {
    await p.goto('/ai-match');
    await pause(p);
    await pickPhoto(p, 'Elegir de galería');
    await expect(p.getByText(/\d+\s?%/).first()).toBeVisible({ timeout: 60_000 });
    await pause(p, 3500);
    await p.getByText('Contactar al dueño', { exact: true }).first().click();
    await expect(p).toHaveURL(/\/match\//);
    await pause(p, 4000);
  });
});

test('06 dueña confirma y vuelve a casa', async ({ browser }) => {
  await clip(browser, '06-duena-confirma-coincidencia-y-volvio-a-casa', 'owner', async (p) => {
    await p.goto('/notifications');
    await expect(p.getByText('¡Encontraron a Roquito!')).toBeVisible({ timeout: 40_000 });
    await pause(p, 2500);
    await p.getByText('¡Encontraron a Roquito!').first().click();
    await expect(p).toHaveURL(/\/match\//);
    await pause(p, 3000);
    await p.getByText('¡Es mi mascota!', { exact: true }).click();
    await pause(p);
    await p.getByText('Volvió a casa gracias a Roquito').click();
    await pause(p);
    await p.goto(state.petUrl);
    await expect(p.getByText('¡Volvió a casa!')).toBeVisible();
    await pause(p, 4000);
  });
});
