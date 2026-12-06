import { expect, test } from '@playwright/test';

test('user can log in, reach the UMCG menu, and log out', async ({ page }) => {
  await page.route('**/challenges.cloudflare.com/turnstile/v0/api.js*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `
        window.turnstile = {
          render: function (_el, opts) {
            window.__turnstileOpts = opts;
            return 'e2e-widget';
          },
          execute: function () {
            if (window.__turnstileOpts && window.__turnstileOpts.callback) {
              window.__turnstileOpts.callback('e2e-turnstile-token');
            }
          },
          reset: function () {},
          remove: function () {}
        };
        if (typeof window.__umcgTurnstileOnLoad === 'function') {
          window.__umcgTurnstileOnLoad();
        }
      `,
    });
  });

  await page.route('**/api/auth/login', async (route) => {
    expect(route.request().headers()['x-turnstile-token']).toBe('e2e-turnstile-token');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        two_factor_required: false,
        token: 'e2e-jwt-token',
        user: {
          uuid: 'u1',
          name_first: 'Emma',
          name_last: 'de Vries',
          email: 'emma.devries@sintmaria.example.com',
          status: 'ONBOARDING',
          company_uuid: 'c1',
          created: '2026-11-18T12:00:00Z',
          totp_enabled: false,
        },
      }),
    });
  });

  await page.route('**/api/auth/logout', async (route) => {
    await route.fulfill({ status: 204 });
  });

  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByTestId('email-input').fill('emma.devries@sintmaria.example.com');
  await page.getByTestId('password-input').fill('password123');
  await page.getByTestId('login-button').click();

  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByTestId('welcome-text')).toHaveText('Welkom terug Emma de Vries!');

  await page.getByTestId('logout-button').click();
  await expect(page).toHaveURL(/\/login$/);
});

test('admin user logs in directly to CMS and can navigate CMS sections', async ({ page }) => {
  await page.route('**/challenges.cloudflare.com/turnstile/v0/api.js*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `
        window.turnstile = {
          render: function (_el, opts) {
            window.__turnstileOpts = opts;
            return 'e2e-widget';
          },
          execute: function () {
            if (window.__turnstileOpts && window.__turnstileOpts.callback) {
              window.__turnstileOpts.callback('e2e-turnstile-token');
            }
          },
          reset: function () {},
          remove: function () {}
        };
        if (typeof window.__umcgTurnstileOnLoad === 'function') {
          window.__umcgTurnstileOnLoad();
        }
      `,
    });
  });

  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        two_factor_required: false,
        token: 'e2e-admin-jwt',
        user: {
          uuid: 'u-admin',
          name_first: 'Admin',
          name_last: 'User',
          email: 'admin@demo-hospital.test',
          status: 'ACTIVE',
          company_uuid: 'c1',
          created: '2026-11-18T12:00:00Z',
          totp_enabled: false,
          general_admin: true,
        },
      }),
    });
  });

  await page.route('**/api/cms/cases', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.route('**/api/cms/theories', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.route('**/api/cms/modules', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.route('**/api/auth/logout', async (route) => {
    await route.fulfill({ status: 204 });
  });

  await page.goto('/login');
  await page.getByTestId('email-input').fill('admin@demo-hospital.test');
  await page.getByTestId('password-input').fill('password123');
  await page.getByTestId('login-button').click();

  await expect(page).toHaveURL(/\/cms$/);
  await expect(page.getByTestId('cms-heading')).toHaveText('Welkom Admin User');

  await page.getByTestId('cms-module-button').click();
  await expect(page).toHaveURL(/\/cms\/modules$/);

  await page.getByTestId('cms-accounts-button').click();
  await expect(page).toHaveURL(/\/cms\/users$/);

  await page.getByTestId('logout-button').click();
  await expect(page).toHaveURL(/\/login$/);
});
