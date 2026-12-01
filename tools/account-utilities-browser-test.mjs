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
          if (url.pathname.endsWith('/act_200')) return json({ account_id: globalThis.budgetError ? '300' : '200',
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
          if (url.pathname.endsWith('/adsets')) {
            if (!globalThis.releaseAdsets) await new Promise((resolve) => { globalThis.releaseAdsets = resolve; });
            return json({ data: [
            { ...active, id: '201', campaign_id: '101', name: 'US evergreen', daily_budget: '6000' },
            { ...active, id: '202', campaign_id: '101', name: 'CA evergreen', daily_budget: '4000' },
            { ...active, id: '203', campaign_id: '102', name: 'Brand exact' },
            { ...active, id: '204', campaign_id: '102', name: 'Brand broad', daily_spend_cap: '4500' },
            { ...active, id: '205', campaign_id: '103', name: 'Holiday audience' },
            ] });
          }
          return json({ error: { message: 'Unexpected Graph endpoint' } });
        };
      });
      const source = await browser.newPage();
      await serveFixture(source, fixture, manager + '200&delay=450');
      const destination = await browser.newPage();
      await serveFixture(destination, fixture, manager + '300');
      const tabs = await worker.evaluate(() => chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' }));
      const sourceId = tabs.find((tab) => tab.url.includes('act=200')).id;
      const destinationId = tabs.find((tab) => tab.url.includes('act=300')).id;
      await source.bringToFront();
      await until(() => worker.evaluate((id) => chrome.tabs.sendMessage(id, { action: 'toggleSidebar' }), sourceId), 'sidebar injection');
      const frame = await until(() => source.frames().find((candidate) => candidate.url().includes('mode=sidebar')), 'sidebar controls');
      await frame.waitForSelector('#accountTab', { visible: true });
      await frame.click('#accountTab');
      await frame.waitForSelector('#accountWorkspace[aria-label="Ads Manager account utilities"]', { visible: true });
      await clickText(frame, 'Active Budget Calculator');
      const page = await until(async () => {
        const target = browser.targets().find((candidate) => candidate.type() === 'page' && candidate.url().includes('/ui/account-tools.html'));
        return target?.page();
      }, 'account utilities tab');
      await expectProgress(page, 'Reading ad sets', 'Refresh calculation');
      assert.equal(await page.$eval('.account-progress-dots', (dots) => getComputedStyle(dots, '::after').animationName),
        'adops-dots');
      const activity = await page.$eval('#progress', async (line) => {
        let mutations = 0;
        const observer = new MutationObserver((records) => { mutations += records.length; });
        observer.observe(line, { subtree: true, childList: true, characterData: true, attributes: true });
        await new Promise((resolve) => setTimeout(resolve, 500));
        observer.disconnect();
        return mutations;
      });
      assert.equal(activity, 0);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      assert.equal(await page.$eval('.account-progress-dots', (dots) => getComputedStyle(dots, '::after').animationName), 'none');
      await worker.evaluate(() => globalThis.releaseAdsets());
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Northstar Demo Account'));
      await expectIdle(page);
      const budget = await page.$eval('#tool', (node) => node.textContent);
      assert.match(budget, /Combined daily\s*USD\s*260\.00/);
      assert.match(budget, /Combined lifetime\s*USD\s*480\.00/);
      assert.match(budget, /ABO 38\.46% \/ CBO 61\.54%/);
      assert.match(await page.$eval('.campaign-results thead', (head) => head.textContent), /Daily budgetLifetime budget/);
      await page.type('input[type="search"]', '102');
      assert.equal(await page.$$eval('.campaign-results tbody tr', (rows) => rows.length), 1);
      assert.match(await page.$eval('.campaign-results tbody', (body) => body.textContent), /Brand search/);
      await page.$eval('input[type="search"]', (input) => {
        input.value = '';
        input.dispatchEvent(new Event('input'));
        input.blur();
      });
      await page.setViewport({ width: 390, height: 800 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
      await worker.evaluate(() => chrome.storage.local.set({ adLibraryTheme: 'dark' }));
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
      await worker.evaluate(() => chrome.storage.local.set({ adLibraryTheme: 'light' }));
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
      await page.setViewport({ width: 1280, height: 900 });
      assert.ok((await worker.evaluate(() => globalThis.budgetRequests)).some((entry) => entry.after === 'page2'));
      assert.ok((await worker.evaluate(() => globalThis.budgetRequests)).every((entry) => entry.method === 'GET'));
      assert.equal(await source.evaluate(() => window.fixtureColumns().applies), 0);
      if (process.argv.includes('--account-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/active-budgets.png'), fullPage: true });
      }
      await worker.evaluate(() => { globalThis.budgetError = true; });
      await clickText(page, 'Refresh calculation');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('unexpected account'));
      await expectIdle(page);

      await page.click('#presetsLink');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Capture Current Columns'));
      await page.evaluate(async () => {
        const capture = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Capture Current Columns');
        capture.click();
        capture.click();
      });
      await expectProgress(page, 'Capturing columns', 'Capture Current Columns');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Captured 6 columns'));
      await expectIdle(page);
      await page.$eval('input[placeholder="Preset name"]', (input) => {
        input.value = 'Weekly review';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await clickText(page, 'Save Local Preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Saved locally'));
      await page.reload();
      await page.waitForSelector('#preset-capture', { visible: true });
      await clickText(page, 'Use Saved Preset');
      await page.waitForSelector('#preset-saved', { visible: true });
      assert.equal(await page.$eval('#preset-capture', (node) => node.hidden), true);
      await page.$eval('#preset-saved select', (select) => {
        select.value = [...select.options].find((option) => option.textContent === 'Weekly review').value;
        select.dispatchEvent(new Event('change'));
      });
      assert.equal(await page.$$eval('.metric-order li', (rows) => rows.length), 6);
      await page.evaluate((id) => {
        const label = [...document.querySelectorAll('label')].find((item) => item.textContent.startsWith('Destination tab'));
        const select = label.querySelector('select');
        select.value = String(id);
        select.dispatchEvent(new Event('change'));
      }, destinationId);
      await clickText(page, 'Preview Transfer', 'Checking metric compatibility');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Review transfer to account 300'));
      const review = await page.$eval('#tool', (node) => node.textContent);
      assert.match(review, /6 source metrics \/ 3 compatible/);
      assert.match(review, /Missing or ambiguous \(1\)Reach/);
      assert.match(review, /Custom metrics requiring manual mapping \(2\)/);
      if (process.argv.includes('--account-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/column-presets.png'), fullPage: true });
      }
      page.once('dialog', (dialog) => dialog.accept());
      await clickText(page, 'Apply Preset', 'Applying preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent === 'Transfer requires review');
      await expectIdle(page);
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
      await clickText(page, 'Save New Native Preset', 'Saving new native preset');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Verified the new native preset'));
      await expectIdle(page);
      assert.deepEqual(await destination.evaluate(() => window.fixtureColumns().nativeNames), ['Performance', 'Weekly review']);
    });
  });

  await run('virtual column capture verifies all positions and restores the source scroll', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      const source = await browser.newPage();
      await serveFixture(source, fixture, manager + '200&open=1&columnsUI=virtual&long=1');
      const original = await source.evaluate(() => {
        const viewport = document.getElementById('selected').parentElement;
        viewport.scrollTop = 260;
        return viewport.scrollTop;
      });
      assert.equal(original, 260);
      await source.waitForFunction(() => document.querySelector('#selected li').getAttribute('aria-posinset') === '11');
      const { id } = await worker.evaluate(async () => (await chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' }))[0]);
      const url = await worker.evaluate((id) => chrome.runtime.getURL('ui/account-tools.html?view=presets&act=200&tab=' + id), id);
      const page = await browser.newPage();
      await page.goto(url);
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Capture Current Columns'));
      await clickText(page, 'Capture Current Columns');
      await page.waitForFunction(() => !document.getElementById('notice').hidden && document.getElementById('progress').hidden);
      assert.match(await page.$eval('#notice', (notice) => notice.textContent), /Captured 48 columns/);
      await expectIdle(page);
      const names = await page.$$eval('.metric-order input', (inputs) => inputs.map((input) => input.value));
      assert.equal(names[0], 'Campaign');
      assert.equal(names.at(-1), 'Fixture metric 41');
      assert.equal(new Set(names).size, 48);
      assert.equal(await source.$eval('#selected', (list) => list.parentElement.scrollTop), original);
      assert.equal(await source.evaluate(() => window.fixtureColumns().applies), 0);
      await source.$eval('#selected', (list) => list.setAttribute('aria-rowcount', '99'));
      await clickText(page, 'Capture Current Columns');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Incomplete selected columns'));
      await expectIdle(page);
      assert.equal(await page.$$eval('.metric-order input', (inputs) => inputs.length), 48);
    });
  });
}

function expectIdle(page) {
  return page.waitForFunction(() => document.getElementById('progress').hidden);
}

function expectProgress(page, message, button) {
  return page.waitForFunction((message, button) => !document.getElementById('progress').hidden &&
    document.getElementById('progress-label').textContent === message &&
    [...document.querySelectorAll('button')].find((node) => node.textContent === button)?.disabled, {}, message, button);
}

async function clickText(page, text, progress) {
  const state = await page.evaluate(async (text, progress) => {
    const control = [...document.querySelectorAll('button')].find((button) =>
      (button.querySelector('.action-title')?.textContent || button.textContent).trim() === text);
    if (!control || control.disabled) throw new Error('Expected enabled control: ' + text);
    control.click();
    if (!progress) return null;
    await Promise.resolve();
    return [control.disabled, document.getElementById('progress').hidden, document.getElementById('progress-label').textContent];
  }, text, progress);
  if (progress) assert.deepEqual(state, [true, false, progress]);
}
