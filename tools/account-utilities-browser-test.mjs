import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fixture = readFileSync(new URL('./fixtures/account-columns.html', import.meta.url), 'utf8');
const manager = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=';

export async function accountUtilitiesBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root }) {
  await run('account utilities launch without ad selections and verify budget and column results', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      await worker.evaluate(async () => {
        await chrome.storage.session.set({ fbAccessToken: 'budget-fixture-only' });
        globalThis.budgetRequests = [];
        const json = (data) => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
        globalThis.fetch = async (input, { method = 'GET' } = {}) => {
          const url = new URL(input);
          globalThis.budgetRequests.push({ method, path: url.pathname, after: url.searchParams.get('after') });
          if (method !== 'GET' || url.hostname !== 'graph.facebook.com') return json({ error: { message: 'Unexpected request' } });
          const active = { status: 'ACTIVE', effective_status: 'ACTIVE' };
          if (url.pathname.endsWith('/act_200')) return json({ account_id: '200',
            name: 'Northstar Demo Account', currency: 'USD', timezone_name: 'America/New_York' });
          if (url.pathname.endsWith('/campaigns')) {
            if (!url.searchParams.has('after')) return json({ data: [
              { ...active, id: '101', name: 'Evergreen prospecting' },
              { ...active, id: '102', name: 'Brand search', daily_budget: '16000' },
            ], paging: { next: 'https://example.org/unused-next', cursors: { after: 'page2' } } });
            return json({ data: [
              { ...active, id: '103', name: 'Holiday remarketing', lifetime_budget: '48000' },
              { id: '104', name: 'Paused campaign', status: 'PAUSED', effective_status: 'PAUSED', daily_budget: '10000' },
            ] });
          }
          if (url.pathname.endsWith('/adsets')) return json({ data: [
            { ...active, id: '201', campaign_id: '101', name: 'US evergreen', daily_budget: '6000' },
            { ...active, id: '202', campaign_id: '101', name: 'CA evergreen', daily_budget: '4000' },
            { ...active, id: '203', campaign_id: '102', name: 'Brand exact' },
            { ...active, id: '204', campaign_id: '102', name: 'Brand broad', daily_spend_cap: '4500' },
            { ...active, id: '205', campaign_id: '103', name: 'Holiday audience' },
          ] });
          return json({ error: { message: 'Unexpected Graph endpoint' } });
        };
      });
      const source = await browser.newPage();
      await serveFixture(source, fixture, manager + '200');
      const destination = await browser.newPage();
      await serveFixture(destination, fixture, manager + '300');
      const tabs = await worker.evaluate(() => chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' }));
      const sourceId = tabs.find((tab) => tab.url.includes('act=200')).id;
      const destinationId = tabs.find((tab) => tab.url.includes('act=300')).id;
      await source.bringToFront();
      await until(() => worker.evaluate((id) => chrome.tabs.sendMessage(id, { action: 'toggleSidebar' }), sourceId), 'sidebar injection');
      const frame = await until(() => source.frames().find((candidate) => candidate.url().includes('mode=sidebar')), 'sidebar controls');
      await frame.waitForSelector('[aria-label="Ads Manager account utilities"]');
      await clickText(frame, 'Calculate Active Budgets');
      const page = await until(async () => {
        const target = browser.targets().find((candidate) => candidate.type() === 'page' && candidate.url().includes('/ui/account-tools.html'));
        return target?.page();
      }, 'account utilities tab');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Northstar Demo Account'));
      const budget = await page.$eval('#tool', (node) => node.textContent);
      assert.match(budget, /Combined daily\s*USD\s*260\.00/);
      assert.match(budget, /Combined lifetime\s*USD\s*480\.00/);
      assert.match(budget, /ABO 38\.46% \/ CBO 61\.54%/);
      assert.ok((await worker.evaluate(() => globalThis.budgetRequests)).some((entry) => entry.after === 'page2'));
      assert.ok((await worker.evaluate(() => globalThis.budgetRequests)).every((entry) => entry.method === 'GET'));
      assert.equal(await source.evaluate(() => window.fixtureColumns().applies), 0);
      if (process.argv.includes('--account-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/active-budgets.png'), fullPage: true });
      }

      await page.click('#presetsLink');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Capture Current Columns'));
      await clickText(page, 'Capture Current Columns');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Captured 6 columns'));
      await page.$eval('input[placeholder="Preset name"]', (input) => {
        input.value = 'Weekly review';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await clickText(page, 'Save Local Preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Saved locally'));
      await page.evaluate((id) => {
        const label = [...document.querySelectorAll('label')].find((item) => item.textContent.startsWith('Destination tab'));
        const select = label.querySelector('select');
        select.value = String(id);
        select.dispatchEvent(new Event('change'));
      }, destinationId);
      await clickText(page, 'Preview Transfer');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Review transfer to account 300'));
      const review = await page.$eval('#tool', (node) => node.textContent);
      assert.match(review, /6 source metrics \/ 3 compatible/);
      assert.match(review, /Missing or ambiguous \(1\)Reach/);
      assert.match(review, /Custom metrics requiring manual mapping \(2\)/);
      if (process.argv.includes('--account-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/column-presets.png'), fullPage: true });
      }
      page.once('dialog', (dialog) => dialog.accept());
      await clickText(page, 'Apply Preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent === 'Transfer requires review');
      assert.deepEqual(await destination.evaluate(() => window.fixtureColumns().saved), ['campaign', 'impressions', 'clicks']);
      assert.equal(await destination.evaluate(() => window.fixtureColumns().applies), 1);
      await page.evaluate(() => {
        for (const row of [...document.querySelectorAll('.metric-order li')].slice(3).reverse()) {
          [...row.querySelectorAll('button')].find((button) => button.textContent === 'Remove').click();
        }
      });
      await clickText(page, 'Preview Transfer');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('3 source metrics / 3 compatible'));
      page.once('dialog', (dialog) => dialog.accept());
      await clickText(page, 'Apply Preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent === 'Transfer verified');
      page.once('dialog', (dialog) => dialog.accept());
      await clickText(page, 'Save New Native Preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Verified the new native preset'));
      assert.deepEqual(await destination.evaluate(() => window.fixtureColumns().nativeNames), ['Performance', 'Weekly review']);
    });
  });
}

async function clickText(page, text) {
  await page.evaluate((text) => {
    const control = [...document.querySelectorAll('button')].find((button) =>
      (button.querySelector('.action-title')?.textContent || button.textContent).trim() === text);
    if (!control || control.disabled) throw new Error('Expected enabled control: ' + text);
    control.click();
  }, text);
}
