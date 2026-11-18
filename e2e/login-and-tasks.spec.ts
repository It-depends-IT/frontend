import { expect, test } from '@playwright/test';

test('shows validation errors when the login form is empty', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('login-button').click();
  await expect(page.getByTestId('email-input-error')).toHaveText('Vul je e-mailadres in.');
  await expect(page.getByTestId('password-input-error')).toHaveText('Vul je wachtwoord in.');
});

test('user can log in and add a task', async ({ page }) => {
  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        two_factor_required: false,
        token: 'e2e-jwt-token',
        user: {
          uuid: 'u1',
          name_first: 'Nina',
          name_last: 'Nurse',
          email: 'nina@umcg.nl',
          status: 'ONBOARDING',
          company_uuid: 'c1',
          created: '2026-11-18T12:00:00Z',
          totp_enabled: false,
        },
      }),
    });
  });

  await page.goto('/');

  await page.getByTestId('email-input').fill('nina@umcg.nl');
  await page.getByTestId('password-input').fill('password123');
  await page.getByTestId('login-button').click();

  await expect(page.getByText('Welcome')).toBeVisible();

  await page.getByTestId('task-input').fill('Write tests');
  await page.getByTestId('add-task-button').click();

  await expect(page.getByText('Write tests')).toBeVisible();
  await expect(page.getByTestId('open-count')).toHaveText('1 open');
});
