import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

test('HTTP local login, sessão, CSRF e logout passam pelo proxy Angular', async ({ page }) => {
  test.skip(process.env.ESTACIONAMENTO_HTTP_LOCAL_DEV !== '1', 'Requires explicit local HTTP opt-in and provisioned synthetic SQL user');

  const credentials = JSON.parse(readFileSync(resolve(__dirname, '../../../local-secrets/test-credentials.json'), 'utf8')) as {
    username: string;
    password: string;
  };
  const browserOrigin = 'http://localhost:4200';
  const apiOrigins = new Set<string>();
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) {
      apiOrigins.add(new URL(request.url()).origin);
    }
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.getByLabel('Usuário').fill(credentials.username);
  await page.getByLabel('Senha').fill(credentials.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText(`Sessão ativa: ${credentials.username} (caixa)`)).toBeVisible();

  await page.getByRole('button', { name: 'Verificar sessão' }).click();
  await expect(page.getByText(`Sessão ativa: ${credentials.username} (caixa)`)).toBeVisible();

  // Query the full context: cookies scoped to /api do not match the origin's `/` path.
  const cookies = await page.context().cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name === 'Estacionamento.Session.LocalHttp');
  const antiforgeryCookie = cookies.find((cookie) => cookie.name === 'Estacionamento.Antiforgery.LocalHttp');
  expect(sessionCookie).toMatchObject({ domain: 'localhost', path: '/api', httpOnly: true, secure: false, sameSite: 'Lax' });
  expect(antiforgeryCookie).toMatchObject({ domain: 'localhost', path: '/api', httpOnly: true, secure: false, sameSite: 'Lax' });
  expect(cookies.find((cookie) => cookie.name === 'Estacionamento.Session')).toBeUndefined();

  const csrfStatus = await page.evaluate(async () =>
    (await fetch('/api/v1/session/logout', { method: 'POST' })).status);
  expect(csrfStatus).toBe(403);
  await expect(page.getByText(`Sessão ativa: ${credentials.username} (caixa)`)).toBeVisible();

  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  const sessionAfterLogout = await page.evaluate(async () =>
    (await fetch('/api/v1/session')).status);
  expect(sessionAfterLogout).toBe(401);
  expect([...apiOrigins]).toEqual([browserOrigin]);
});
