import assert from 'node:assert/strict';
import { join } from 'node:path';

const fixture = '<!doctype html><title>Ads Manager budget fixture</title><main><h1>Campaigns</h1></main>';
const manager = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=';

export async function accountUtilitiesBrowserTests({ run, withBrowser, startExtension, serveFixture, until, root }) {
  await run('budget utility launches without ad selections and verifies budget results', async () => {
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
            { ...active, id: '206', campaign_id: '101', name: 'UK launch', daily_budget: '2000', start_time: '2099-01-01T00:00:00Z' },
            { ...active, id: '207', campaign_id: '101', name: 'New hooks', daily_budget: '1000' },
            ] });
          }
          if (url.pathname.endsWith('/ads')) return json({ data: url.searchParams.get('effective_status').includes('PENDING_REVIEW') ?
            [{ id: '301', adset_id: '207', effective_status: 'PENDING_REVIEW' }] : [] });
          if (url.pathname.endsWith('/insights')) return json({ data: url.searchParams.get('date_preset') === 'maximum' ?
            [{ campaign_id: '103', spend: '120.00' }] : url.searchParams.get('level') === 'campaign' ?
              [{ campaign_id: '102', spend: '40.00' }] : [{ adset_id: '201', spend: '25.00' }] });
          return json({ error: { message: 'Unexpected Graph endpoint' } });
        };
      });
      const source = await browser.newPage();
      await serveFixture(source, fixture, manager + '200&delay=450');
      const tabs = await worker.evaluate(() => chrome.tabs.query({ url: 'https://adsmanager.facebook.com/*' }));
      const sourceId = tabs.find((tab) => tab.url.includes('act=200')).id;
      await source.bringToFront();
      await until(() => worker.evaluate((id) => chrome.tabs.sendMessage(id, { action: 'toggleSidebar' }), sourceId), 'sidebar injection');
      const frame = await until(() => source.frames().find((candidate) => candidate.url().includes('mode=sidebar')), 'sidebar controls');
      const accountTab = await frame.waitForSelector('#accountTab', { visible: true });
      await accountTab.press('Enter');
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
      assert.match(budget, /Total daily\s*USD\s*290\.00Spent today\s*USD\s*65\.00Left today\s*USD\s*225\.00/);
      assert.match(budget, /Total lifetime\s*USD\s*480\.00Spent so far\s*USD\s*120\.00/);
      assert.match(budget, /ABO 44\.83% \/ CBO 55\.17%/);
      assert.match(await page.$eval('.campaign-results thead', (head) => head.textContent), /Daily budgetSpent todayLifetime budgetSpent so far/);
      assert.match(budget, /Northstar Demo Account · Whole account/);
      assert.deepEqual(await page.$$eval('.budget-states tbody tr', (rows) => rows.map((row) => [row.cells[0].textContent, row.cells[1].textContent.replace(/\s/g, ' ')])),
        [['Active', 'USD 260.00'], ['In review', 'USD 10.00'], ['Processing', 'USD 0.00'], ['Scheduled', 'USD 20.00']]);
      if (process.env.AMH_BUDGET_SHOT) await page.screenshot({ path: process.env.AMH_BUDGET_SHOT, fullPage: true });
      // Tick one campaign in Ads Manager, then switch the scope.
      await source.evaluate(() => history.replaceState(null, '', location.href + '&selected_campaign_ids=102'));
      const scope = (value) => page.evaluate((next) => {
        const select = [...document.querySelectorAll('select')].find((entry) => entry.textContent.includes('Whole account'));
        select.value = next;
        select.dispatchEvent(new Event('change'));
      }, value);
      await scope('selected');
      await page.waitForFunction(() => /1 selected campaign only[\s\S]*Total daily\s*USD\s*160\.00Spent today\s*USD\s*40\.00/.test(document.getElementById('tool').textContent));
      await source.evaluate(() => history.replaceState(null, '', location.href.replace('&selected_campaign_ids=102', '')));
      await scope('selected');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('Nothing is selected'));
      await scope('all');
      await page.waitForFunction(() => document.getElementById('tool').textContent.includes('Whole account ·') ||
        document.querySelectorAll('.campaign-results tbody tr').length === 3);
      await expectIdle(page);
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
      if (process.argv.includes('--account-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/active-budgets.png'), fullPage: true });
      }
      await worker.evaluate(() => { globalThis.budgetError = true; });
      await clickText(page, 'Refresh calculation');
      await page.waitForFunction(() => document.getElementById('notice').textContent.includes('unexpected account'));
      await expectIdle(page);

    });
  });
}

function expectIdle(page) {
  return page.waitForFunction(() => document.getElementById('progress').hidden &&
    [...document.querySelectorAll('button')].some((button) => button.textContent === 'Refresh calculation' && !button.disabled));
}

function expectProgress(page, message, button) {
  return page.waitForFunction((message, button) => !document.getElementById('progress').hidden &&
    document.getElementById('progress-label').textContent === message &&
    [...document.querySelectorAll('button')].find((entry) => entry.textContent === button)?.disabled, {}, message, button);
}

function clickText(page, text) {
  return page.evaluate((text) => {
    const control = [...document.querySelectorAll('button')].find((button) =>
      (button.querySelector('.action-title')?.textContent || button.textContent).trim() === text);
    if (!control || control.disabled) throw new Error(`Expected enabled control ${text}`);
    control.click();
  }, text);
}
