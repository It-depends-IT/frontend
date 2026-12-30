import { expect, test } from '@playwright/test';

test('user can log in, open Inwerken kraamafdeling, complete a case, and log out', async ({
  page,
}) => {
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

  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
  });

  await page.route('**/api/auth/login', async (route) => {
    expect(route.request().headers()['x-turnstile-token']).toBe('e2e-turnstile-token');
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        two_factor_required: false,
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

  await page.route('**/api/courses/modules', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          uuid: 'mod-kraam',
          department_uuid: 'dep-1',
          title: 'Inwerken kraamafdeling',
          description: 'Inwerkprogramma voor nieuwe verpleegkundigen op de kraamafdeling',
          estimated_study_time: 30,
          certificate_enabled: true,
        },
      ]),
    });
  });

  await page.route('**/api/courses/modules/mod-kraam', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        uuid: 'mod-kraam',
        department_uuid: 'dep-1',
        title: 'Inwerken kraamafdeling',
        description: 'Inwerkprogramma voor nieuwe verpleegkundigen op de kraamafdeling',
        estimated_study_time: 30,
        certificate_enabled: true,
      }),
    });
  });

  await page.route('**/api/courses/modules/mod-kraam/cases', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          uuid: 'case-pph',
          module_uuid: 'mod-kraam',
          name: 'Haemorrhagia postpartum',
          description: 'Mw C vloeit na haar bevalling.',
          background_text: 'Dit is mw C. Zij is 6 uur geleden bevallen van een zoon, Jesse.',
          estimated_study_time: 10,
          sort_index: 0,
          type: 'CASE',
          start_question_uuid: 'q-1',
          progress: {
            user_uuid: 'u1',
            case_uuid: 'case-pph',
            status: 'NOT_STARTED',
            current_question_uuid: null,
            started_at: null,
            completed_at: null,
            deadline: null,
          },
        },
      ]),
    });
  });

  await page.route('**/api/courses/modules/mod-kraam/cases/case-pph', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        uuid: 'case-pph',
        module_uuid: 'mod-kraam',
        name: 'Haemorrhagia postpartum',
        description: 'Mw C vloeit na haar bevalling.',
        background_text: 'Dit is mw C. Zij is 6 uur geleden bevallen van een zoon, Jesse.',
        estimated_study_time: 10,
        sort_index: 0,
        type: 'CASE',
        start_question_uuid: 'q-1',
        progress: {
          user_uuid: 'u1',
          case_uuid: 'case-pph',
          status: 'NOT_STARTED',
          current_question_uuid: null,
          started_at: null,
          completed_at: null,
          deadline: null,
        },
      }),
    });
  });

  await page.route('**/api/courses/modules/mod-kraam/cases/case-pph/terms', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          uuid: 'term-1',
          case_uuid: 'case-pph',
          term: 'Episiotomie',
          description: "Ook wel een 'knip' genoemd.",
        },
      ]),
    });
  });

  await page.route('**/api/courses/modules/mod-kraam/cases/case-pph/start', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user_uuid: 'u1',
        case_uuid: 'case-pph',
        status: 'DOING',
        current_question_uuid: 'q-1',
        started_at: '2026-12-05T12:00:00Z',
        completed_at: null,
        deadline: null,
      }),
    });
  });

  await page.route(
    '**/api/courses/modules/mod-kraam/cases/case-pph/questions/current',
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          uuid: 'q-1',
          case_uuid: 'case-pph',
          description: 'Heeft mw C een fluxus gehad?',
          type: 'TRUE_FALSE',
          options: [
            { uuid: 'opt-ja', text: 'Ja' },
            { uuid: 'opt-nee', text: 'Nee' },
          ],
        }),
      });
    },
  );

  await page.route(
    '**/api/courses/modules/mod-kraam/cases/case-pph/questions/q-1/submit',
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          progress: {
            user_uuid: 'u1',
            case_uuid: 'case-pph',
            status: 'COMPLETED',
            current_question_uuid: null,
            started_at: '2026-12-05T12:00:00Z',
            completed_at: '2026-12-05T12:05:00Z',
            deadline: null,
          },
          correct: true,
        }),
      });
    },
  );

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

  await page.getByTestId('menu-cases-button').click();
  await expect(page).toHaveURL(/\/modules$/);
  await expect(page.getByTestId('modules-card-mod-kraam')).toContainText('Inwerken kraamafdeling');

  await page.getByTestId('module-button-mod-kraam').click();
  await expect(page).toHaveURL(/\/modules\/mod-kraam$/);
  await expect(page.getByTestId('case-card-case-pph')).toBeVisible();

  await page.getByTestId('case-action-case-pph').click();
  await expect(page).toHaveURL(/\/modules\/mod-kraam\/cases\/case-pph$/);
  await page.getByTestId('case-intro-next-button').click();
  await expect(page.getByTestId('case-terms-box')).toContainText('Episiotomie');

  await page.getByTestId('case-start-button').click();
  await page.getByTestId('option-button-opt-nee').click();
  await page.getByTestId('submit-answer-button').click();
  await page.getByTestId('case-next-step-button').click();
  await expect(page.getByTestId('case-completed-heading')).toHaveText(
    'Je hebt deze casus doorlopen',
  );

  await page.getByTestId('completed-overview-button').click();
  await expect(page).toHaveURL(/\/modules\/mod-kraam$/);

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

  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
  });

  await page.route('**/api/auth/login', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        two_factor_required: false,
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

  await page.route('**/api/cms/cases*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.route('**/api/cms/theories*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.route('**/api/cms/modules*', async (route) => {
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
