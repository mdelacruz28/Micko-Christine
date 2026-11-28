import { test, expect } from '@playwright/test';
import { localBackend } from '../helpers/neon.mjs';

test('principal sponsor can name a companion for the second reserved seat', async ({ page }) => {
  const backend = await localBackend();
  try {
    await backend.db.query("UPDATE invitations SET invitation_type='couple', reserved_seats=2 WHERE invitation_id='inv-dummy'");
    await page.route('https://script.google.com/**', async route => {
      const result = await backend.call(JSON.parse(route.request().postData()));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(result) });
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'BUKSAN ANG IMBITASYON' }).click();
    await page.locator('input[name="lookup-name"]').fill('Dummy Guest');
    await page.getByRole('button', { name: 'Mag-RSVP sa imbitasyon' }).click();
    await expect(page.getByText('Reserved Seats: 2')).toBeVisible();
    await page.getByText('Joyfully Accepts', { exact: true }).click();
    await page.getByLabel('Ilang upuan ang gagamitin ninyo?').selectOption('2');
    await page.getByLabel('Buong pangalan ng kasama (pangalan at apelyido)').fill('Companion Guest');
    await page.getByLabel('Contact number (required)').fill('09123456789');
    const layout = await page.evaluate(() => {
      const form = document.querySelector('.rsvp-form--invitation').getBoundingClientRect();
      const fields = [...document.querySelectorAll('.rsvp-form--invitation .form-field')].map(field => field.getBoundingClientRect());
      return { formLeft: form.left, formRight: form.right, fieldLeft: Math.min(...fields.map(field => field.left)), fieldRight: Math.max(...fields.map(field => field.right)), overflow: document.documentElement.scrollWidth > innerWidth };
    });
    expect(layout.overflow).toBe(false);
    expect(layout.fieldLeft).toBeGreaterThanOrEqual(layout.formLeft - 1);
    expect(layout.fieldRight).toBeLessThanOrEqual(layout.formRight + 1);
    await page.getByRole('button', { name: 'Submit RSVP' }).click();
    await expect(page.getByRole('heading', { name: 'Your RSVP has been saved' })).toBeVisible();
    await expect(page.locator('.rsvp-names')).toContainText('Companion Guest');

    const rows = (await backend.db.query('SELECT attending_count,response_json FROM responses')).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].attending_count).toBe(2);
    expect(JSON.parse(rows[0].response_json).attendeeNames).toEqual(['Dummy Guest', 'Companion Guest']);
  } finally {
    await backend.db.close();
  }
});
