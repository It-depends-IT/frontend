import { expect, test } from '@playwright/test';

test.describe('Admin dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Spec 012: provide an authenticated mock session for route restoration.
    await page.addInitScript(() => {
      sessionStorage.setItem('umcg_auth_token', 'e2e-admin-token');
    });

    // Spec 012: mock auth restoration with admin access.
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

  test('shows counts, switches modules and content types, and opens recent items', async ({ page }) => {
    await page.route('**/api/cms/modules*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            uuid: 'module-1',
            department_uuid: 'dep-1',
            title: 'Kraamzorg',
            description: null,
            estimated_study_time: null,
            certificate_enabled: false,
          },
          {
            uuid: 'module-2',
            department_uuid: 'dep-1',
            title: 'Acute Zorg',
            description: null,
            estimated_study_time: null,
            certificate_enabled: false,
          },
        ]),
      });
    });

    await page.route('**/api/cms/cases*', async (route) => {
      const url = route.request().url();
      if (url.includes('status=ARCHIVED')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              uuid: 'case-arch',
              module_uuid: 'module-2',
              name: 'Gearchiveerde casus',
              type: 'CASE',
              status: 'ARCHIVED',
              sort_index: 3,
              updated_at: '2026-12-10T10:00:00Z',
            },
          ]),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            uuid: 'case-1',
            module_uuid: 'module-1',
            name: 'Actief bloedverlies na bevalling V2',
            type: 'CASE',
            status: 'PUBLISHED',
            sort_index: 1,
            updated_at: '2026-12-14T10:00:00Z',
          },
          {
            uuid: 'case-2',
            module_uuid: 'module-1',
            name: 'Concept casus',
            type: 'CASE',
            status: 'CONCEPT',
            sort_index: 2,
            updated_at: '2026-12-13T10:00:00Z',
          },
          {
            uuid: 'test-1',
            module_uuid: 'module-2',
            name: 'Eindtoets Acute Zorg',
            type: 'TEST',
            status: 'PUBLISHED',
            sort_index: 1,
            updated_at: '2026-12-12T10:00:00Z',
          },
        ]),
      });
    });

    await page.route('**/api/cms/theories*', async (route) => {
      const url = route.request().url();
      if (url.includes('status=ARCHIVED')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: 'null',
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            uuid: 'theory-1',
            module_uuid: 'module-1',
            name: 'Borstvoeding en voedingssignalen',
            status: 'PUBLISHED',
            sort_index: 1,
            updated_at: '2026-12-14T12:00:00Z',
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

    await expect(page.getByTestId('dashboard-module-selector-value')).toHaveText('Alle modules');
    await expect(page.getByTestId('dashboard-type-selector-value')).toHaveText('Casussen');

    // Switch to Kraamzorg and verify counts update without horizontal overflow
    await page.getByTestId('dashboard-module-selector-next').click();
    await expect(page.getByTestId('dashboard-module-selector-value')).toHaveText('Kraamzorg');

    // Switch smaller content-type selector to Theorie and Eindtoetsen
    await page.getByTestId('dashboard-type-selector-next').click();
    await expect(page.getByTestId('dashboard-type-selector-value')).toHaveText('Theorie');
    await page.getByTestId('dashboard-type-selector-next').click();
    await expect(page.getByTestId('dashboard-type-selector-value')).toHaveText('Eindtoetsen');

    await expect(
      page.getByRole('heading', { name: 'Actief bloedverlies na bevalling V2' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Borstvoeding en voedingssignalen' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bekijk Casus' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bekijk Theorie' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bekijk Eindtoets' })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('retries the CMS dashboard requests after an API error', async ({ page }) => {
    let attempts = 0;
    await page.route('**/api/cms/modules*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: 'null',
      });
    });

    await page.route('**/api/cms/cases*', async (route) => {
      attempts += 1;
      if (attempts <= 2) {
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
        body: 'null',
      });
    });

    await page.route('**/api/cms/theories*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: 'null',
      });
    });

    await page.goto('/cms');

    await expect(page.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Er zijn nog geen wijzigingen.')).toBeVisible();
  });
});
