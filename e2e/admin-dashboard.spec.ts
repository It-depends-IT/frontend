import { expect, test } from '@playwright/test';

test.describe('Admin dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Spec 012: provide an authenticated mock session for route restoration.
    await page.addInitScript(() => {
      sessionStorage.setItem('umcg_auth_token', 'e2e-admin-token');
    });

    // Spec 012: mock auth restoration.
    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          uuid: 'admin-1',
          name_first: 'Emma',
          name_last: 'de Vries',
          email: 'emma@umcg.nl',
          status: 'ACTIVE',
          company_uuid: 'hospital-1',
          created: '2026-01-01',
          totp_enabled: false,
          general_admin: true,
        }),
      });
    });
  });

  test('shows header, counts, and recent items from the CMS API', async ({ page }) => {
    // Spec 012: mock the CMS cases and theories endpoints.
    await page.route('**/api/cms/cases', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            uuid: 'case-1',
            module_uuid: 'module-1',
            name: 'Actief bloedverlies na bevalling V2',
            type: 'CASE',
            sort_index: 1,
          },
          {
            uuid: 'test-1',
            module_uuid: 'module-1',
            name: 'Eindtoets Kraamzorg',
            type: 'TEST',
            sort_index: 2,
          },
        ]),
      });
    });

    await page.route('**/api/cms/theories', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            uuid: 'theory-1',
            module_uuid: 'module-1',
            name: 'Borstvoeding en voedingssignalen',
            sort_index: 1,
          },
        ]),
      });
    });

    await page.goto('/cms/dashboard');
    await expect(page).toHaveURL(/\/cms$/);

    await expect(page.getByText('Dashboard', { exact: true })).toBeVisible();
    await expect(page.getByText('Kraamafdeling Oefenen', { exact: true })).toBeVisible();
    await expect(page.getByTestId('cms-module-button')).toBeVisible();
    await expect(page.getByTestId('cms-accounts-button')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Welkom Emma de Vries' })).toBeVisible();
    await expect(page.getByText('Gepubliceerd')).toBeVisible();
    await expect(page.getByText('Concept')).toBeVisible();
    await expect(page.getByText('Gearchiveerd')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Actief bloedverlies na bevalling V2' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Borstvoeding en voedingssignalen' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bekijk Casus' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bekijk Theorie' })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('retries the CMS dashboard requests after an API error', async ({ page }) => {
    // Spec 012: first failure and second success verify the Retry action.
    let attempts = 0;
    await page.route('**/api/cms/cases', async (route) => {
      attempts += 1;
      if (attempts === 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ title: 'Serverfout' }),
        });
        return;
      }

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

    await page.goto('/cms');

    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Er zijn nog geen wijzigingen.')).toBeVisible();
  });
});
