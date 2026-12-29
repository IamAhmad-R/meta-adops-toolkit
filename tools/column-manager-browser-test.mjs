import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fixture = readFileSync(new URL('./fixtures/column-manager.html', import.meta.url), 'utf8');
const base = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=300&date=today&filter_set=one&filter_set=two';

const click = (page, text, scope = 'body') => page.evaluate((text, scope) => {
  const button = [...document.querySelector(scope).querySelectorAll('button')].find((entry) => entry.textContent.trim() === text && !entry.disabled);
  if (!button) throw new Error(`Button unavailable: ${text}`);
  button.click();
}, text, scope);

export async function columnManagerBrowserTests({ run, withBrowser, startExtension, serveFixture, root }) {
  await run('column toolbar verifies rendered views, preserves state, and undoes on the same tab', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      const page = await browser.newPage();
      await serveFixture(page, fixture, base);
      await page.waitForSelector('#adops-column-presets');
      const pageStart = await page.evaluate(() => performance.timeOrigin);
      assert.deepEqual(await page.$eval('#adops-column-presets', (host) => [host.previousElementSibling.textContent,
        host.nextElementSibling.textContent, host.parentElement.getAttribute('role')]), ['Columns: Performance', 'Breakdown', 'toolbar']);
      const trigger = await page.waitForSelector('#adops-column-presets >>> .trigger');
      await trigger.press('Enter');
      await page.waitForSelector('#adops-column-presets >>> .preset');
      assert.equal(await page.$$eval('#adops-column-presets >>> .preset', (rows) => rows.length), 15);
      assert.match(await page.$eval('#adops-column-presets >>> .rows', (element) => element.textContent), /Just spend.*2 cols/);
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert.match(await page.$eval('#adops-column-presets', (host) => host.shadowRoot.activeElement.textContent), /Performance Core \+ Settings/);
      if (process.argv.includes('--column-screenshots')) await page.screenshot({ path: join(root, 'docs/screenshots/column-toolbar.png') });
      const menuBounds = await (await page.$('#adops-column-presets >>> .rows')).boundingBox();
      await page.mouse.move(menuBounds.x + 30, menuBounds.y + 230);
      await page.mouse.down();
      await page.mouse.move(menuBounds.x + 30, menuBounds.y + 80, { steps: 8 });
      await page.mouse.up();
      assert.ok(await page.$eval('#adops-column-presets >>> .rows', (rows) => rows.scrollTop > 100));
      assert.equal(new URL(page.url()).searchParams.get('columns'), null);
      await page.keyboard.press('Escape');
      assert.equal(await trigger.evaluate((button) => button.getAttribute('aria-expanded')), 'false');
      const tableBounds = await (await page.$('#report-scroll')).boundingBox();
      await page.mouse.move(tableBounds.x + 300, tableBounds.y + 64);
      await page.mouse.down();
      await page.mouse.move(tableBounds.x + 120, tableBounds.y + 64, { steps: 8 });
      await page.mouse.up();
      assert.ok(await page.$eval('#report-scroll', (scroller) => scroller.scrollLeft > 100));
      await trigger.press('Enter');
      await page.$eval('#adops-column-presets', (host) => [...host.shadowRoot.querySelectorAll('.preset')]
        .find((button) => button.querySelector('strong').textContent === 'Just spend').click());
      await page.waitForFunction(() => document.querySelector('#adops-column-presets')?.shadowRoot.querySelector('.notice').textContent.includes('applied and verified'));
      assert.deepEqual(new URL(page.url()).searchParams.getAll('filter_set'), ['one', 'two']);
      assert.equal(new URL(page.url()).searchParams.get('columns'), 'name,spend');
      assert.equal(await page.evaluate(() => window.nativeApplies()), 0);
      assert.equal(await page.evaluate(() => performance.timeOrigin), pageStart);
      await page.$eval('#adops-column-presets', (host) => [...host.shadowRoot.querySelectorAll('.notice button')]
        .find((button) => button.textContent === 'Undo').click());
      await page.waitForFunction(() => document.querySelector('#insights_table_column_preset_dropdown')?.textContent === 'Columns: Performance');
      assert.equal(page.url(), base);
      assert.equal(await page.evaluate(() => performance.timeOrigin), pageStart);
      assert.equal(await page.evaluate(() => localStorage.getItem('ads_manager_custom_column_preset')), null);
      await page.evaluate(() => {
        const toolbar = document.querySelector('#toolbar');
        toolbar.replaceWith(toolbar.cloneNode(true));
      });
      await page.waitForFunction(() => document.querySelectorAll('#adops-column-presets').length === 1 &&
        document.querySelector('#adops-column-presets').shadowRoot?.querySelector('.trigger'));
      await worker.evaluate(() => chrome.storage.local.set({ adLibraryTheme: 'dark' }));
      await page.waitForFunction(() => document.querySelector('#adops-column-presets').dataset.theme === 'dark');
      await page.evaluate(() => {
        history.pushState(null, '', location.href.replace('/campaigns', '/ads'));
        dispatchEvent(new PopStateEvent('popstate'));
      });
      await page.waitForFunction(() => document.querySelector('#adops-column-presets')?.shadowRoot.querySelector('.trigger'));
      assert.equal(await page.$$eval('#adops-column-presets', (nodes) => nodes.length), 1);
      // Switch reporting level without loading another document and apply a user preset.
      await worker.evaluate(() => chrome.storage.local.set({ adopsColumnLibraryV2: { version: 2, revision: 1,
        categories: [{ id: 'bare', name: 'My presets' }], migration: [], presets: [{ id: 'owned-test', name: 'My ad layout',
          category: 'bare', enabled: true, levels: ['ads'], columns: [{ label: 'Ad' }, { id: 'spend' }], icon: 'chart' }] } }));
      const newTrigger = await page.waitForSelector('#adops-column-presets >>> .trigger');
      await newTrigger.press('Enter');
      await page.waitForFunction(() => document.querySelector('#adops-column-presets').shadowRoot.querySelector('.rows').textContent.includes('My ad layout'));
      await page.$eval('#adops-column-presets', (host) => [...host.shadowRoot.querySelectorAll('.preset')]
        .find((button) => button.querySelector('strong').textContent === 'My ad layout').click());
      await page.waitForFunction(() => document.querySelector('#adops-column-presets').shadowRoot.querySelector('.notice').textContent.includes('My ad layout applied and verified'));
      assert.equal(await page.evaluate(() => performance.timeOrigin), pageStart);

      // A clipped virtual row has no native horizontal scroll parent. The table receives wheel deltas.
      const coords = await page.evaluate(() => {
        const viewport = document.querySelector('#report-scroll');
        viewport.style.overflowX = 'hidden';
        const table = viewport.querySelector('table');
        table.setAttribute('role', 'table');
        table.style.cssText = 'min-width:0;overflow:hidden';
        viewport.querySelector('td').innerHTML = '<div role="presentation" style="width:400px;overflow:hidden"><div style="width:1500px">Virtual row</div></div>';
        window.horizontalDelta = 0;
        table.addEventListener('wheel', (event) => { window.horizontalDelta += event.deltaX; });
        const rect = viewport.querySelector('[role="presentation"]').getBoundingClientRect();
        return { x: rect.x + 170, y: rect.y + rect.height / 2 };
      });
      await page.mouse.move(coords.x, coords.y);
      await page.mouse.down();
      await page.mouse.move(coords.x - 130, coords.y, { steps: 7 });
      await page.mouse.up();
      assert.ok(await page.evaluate(() => window.horizontalDelta > 100));
    });
  });

  await run('column presets reload Ads Manager when it ignores the in-page change', async () => {
    await withBrowser(async (browser) => {
      await startExtension(browser);
      const page = await browser.newPage();
      await page.evaluateOnNewDocument(() => window.addEventListener('popstate', (event) => event.stopImmediatePropagation(), true));
      await serveFixture(page, fixture, base);
      const choose = async () => {
        await (await page.waitForSelector('#adops-column-presets >>> .trigger')).press('Enter');
        await page.waitForSelector('#adops-column-presets >>> .preset');
        await page.$eval('#adops-column-presets', (host) => [...host.shadowRoot.querySelectorAll('.preset')]
          .find((button) => button.querySelector('strong').textContent === 'Just spend').click());
      };
      const started = await page.evaluate(() => performance.timeOrigin);
      const headers = () => page.$$eval('thead th', (cells) => cells.map((cell) => cell.textContent));
      // waitForNavigation also resolves for the in-page change, so compare documents.
      const newDocument = (origin) => page.waitForFunction((previous) => performance.timeOrigin !== previous &&
        document.readyState === 'complete', { timeout: 20000 }, origin);
      await choose();
      await newDocument(started);
      await page.waitForFunction(() => document.querySelector('#adops-column-presets')?.shadowRoot.querySelector('.notice')?.textContent.includes('applied and verified'));
      assert.deepEqual(await headers(), ['Campaign', 'Amount spent']);
      assert.deepEqual(new URL(page.url()).searchParams.getAll('filter_set'), ['one', 'two']);
      const applied = await page.evaluate(() => performance.timeOrigin);
      await page.$eval('#adops-column-presets', (host) => [...host.shadowRoot.querySelectorAll('.notice button')]
        .find((button) => button.textContent === 'Undo').click());
      await newDocument(applied);
      assert.equal(page.url(), base);
      assert.deepEqual(await headers(), ['Campaign', 'Delivery', 'Impressions']);
    });
  });

  await run('settings discover account metrics and synchronize edited presets with the toolbar', async () => {
    await withBrowser(async (browser) => {
      const { id, worker } = await startExtension(browser);
      const manager = await browser.newPage();
      await serveFixture(manager, fixture, base);
      await manager.waitForSelector('#adops-column-presets');
      await manager.$eval('[data-metric-category]', (catalog) => {
        catalog.style.cssText = 'height:80px;overflow-y:auto';
        const tabs = document.createElement('div');
        tabs.innerHTML = '<button role="tab" aria-selected="true">Key metrics</button>';
        tabs.setAttribute('role', 'tablist');
        const showAll = document.createElement('button');
        showAll.textContent = 'Show all metrics';
        showAll.onclick = () => {
          const expanded = document.createElement('label');
          expanded.dataset.metricId = 'fixture_expanded';
          expanded.innerHTML = '<input type="checkbox">Expanded catalog metric';
          catalog.prepend(expanded);
          showAll.remove();
        };
        catalog.before(tabs, showAll);
        const spacer = document.createElement('div');
        spacer.style.height = '260px';
        catalog.append(spacer);
        let publish;
        let pending;
        catalog.addEventListener('scroll', () => {
          if (catalog.scrollTop < 170 || catalog.querySelector('[data-metric-id="custom_derived_metrics:88"]')) return;
          clearTimeout(publish);
          const metric = document.createElement('label');
          metric.setAttribute('data-metric-id', 'custom_derived_metrics:88');
          metric.innerHTML = '<input type="checkbox">Metric rendered after scrolling';
          pending?.remove();
          catalog.setAttribute('aria-busy', 'true');
          pending = document.createElement('label');
          pending.style.position = 'absolute';
          pending.dataset.metricId = `fixture_pending_${catalog.scrollTop}`;
          pending.innerHTML = '<input type="checkbox">Loading another group';
          catalog.prepend(pending);
          publish = setTimeout(() => {
            pending.remove();
            catalog.append(metric);
            catalog.removeAttribute('aria-busy');
          }, 70);
        });
      });
      const settings = await browser.newPage();
      await settings.goto(`chrome-extension://${id}/ui/options.html#column-presets`);
      await settings.waitForFunction(() => document.querySelector('#column-settings [aria-label="Ads Manager tab"]')?.value);
      assert.equal(await settings.$$eval('#column-settings tbody td:nth-child(2) strong', (rows) => rows.length), 15);
      const launcherSetting = await settings.waitForSelector('.cp-launcher-setting input');
      await launcherSetting.click();
      await manager.waitForFunction(() => document.querySelector('#adops-column-presets').shadowRoot.querySelector('.desk-launch').hidden,
        { polling: 100 });
      await launcherSetting.click();
      await manager.waitForFunction(() => !document.querySelector('#adops-column-presets').shadowRoot.querySelector('.desk-launch').hidden,
        { polling: 100 });
      if (process.argv.includes('--column-screenshots')) await settings.screenshot({ path: join(root, 'docs/screenshots/column-presets.png'), fullPage: true });
      await manager.bringToFront();
      await manager.waitForFunction(() => document.visibilityState === 'visible');
      await click(settings, 'Discover Account Metrics', '#column-settings');
      await settings.waitForFunction(() => document.querySelector('#column-settings [role="status"]').textContent.includes('picker entries found'), { polling: 100 });
      const discovered = await worker.evaluate(async () => {
        const { adopsColumnCatalogV1 } = await chrome.storage.local.get('adopsColumnCatalogV1');
        return adopsColumnCatalogV1?.['300:campaigns']?.metrics.map(({ id }) => id) || [];
      });
      for (const id of ['custom_derived_metrics:88', 'fixture_expanded']) {
        assert.ok(discovered.includes(id), `Missing picker metric ${id}. Captured: ${discovered.join(', ')}`);
      }
      assert.equal(await manager.$eval('#dialog', (node) => node.hidden), true);
      assert.equal(await manager.evaluate(() => window.nativeApplies()), 0);
      await settings.bringToFront();
      await click(settings, 'Create Preset', '#column-settings');
      await settings.waitForSelector('dialog[open]');
      await settings.$eval('dialog[open] label input[maxlength]', (node) => {
        node.value = 'Fixture spend'; node.dispatchEvent(new Event('input'));
      });
      await settings.$eval('dialog[open] [aria-label="Add Amount spent"]', (node) => node.click());
      await settings.$eval('dialog[open] [aria-label="Add Hook Rate"]', (node) => node.click());
      await click(settings, 'Undo', 'dialog[open]');
      assert.equal(await settings.$$eval('dialog[open] .cp-selected li', (rows) => rows.length), 1);
      await click(settings, 'Redo', 'dialog[open]');
      assert.equal(await settings.$$eval('dialog[open] .cp-selected li', (rows) => rows.length), 2);
      await click(settings, 'Save Preset', 'dialog[open]');
      await settings.waitForFunction(() => !document.querySelector('dialog[open]') && document.querySelector('#column-settings table').textContent.includes('Fixture spend'));
      const trigger = await manager.waitForSelector('#adops-column-presets >>> .trigger');
      await trigger.press('Enter');
      await manager.waitForFunction(() => document.querySelector('#adops-column-presets').shadowRoot.querySelector('.rows').textContent.includes('Fixture spend'));
      await settings.bringToFront();
      const disable = await settings.waitForSelector('[aria-label="Enable Fixture spend"]');
      await disable.press('Space');
      await settings.waitForFunction(async () => {
        const { adopsColumnLibraryV2 } = await chrome.storage.local.get('adopsColumnLibraryV2');
        return adopsColumnLibraryV2?.presets.some((preset) => preset.name === 'Fixture spend' && !preset.enabled);
      });
      await manager.waitForFunction(() => !document.querySelector('#adops-column-presets').shadowRoot.querySelector('.rows').textContent.includes('Fixture spend'));
    });
  });

  await run('reporting desk scrolls saved views and captures all 163 virtualized columns without changing Meta', async () => {
    await withBrowser(async (browser) => {
      const { worker } = await startExtension(browser);
      const page = await browser.newPage();
      await serveFixture(page, fixture, base);
      await page.$eval('[data-selected-columns]', (list) => {
        const pane = document.createElement('div');
        pane.style.cssText = 'overflow-y:auto;height:220px;overflow-anchor:none';
        list.before(pane);
        pane.append(list);
        list.style.cssText = 'margin:0;list-style:none';
        list.setAttribute('aria-rowcount', '163');
        const render = () => {
          const start = Math.min(151, Math.floor(pane.scrollTop / 24));
          list.style.paddingTop = `${start * 24}px`;
          list.style.paddingBottom = `${(151 - start) * 24}px`;
          list.replaceChildren(...Array.from({ length: 12 }, (_, offset) => {
            const index = start + offset;
            const row = document.createElement('li');
            row.style.height = '24px';
            row.setAttribute('aria-posinset', index + 1);
            row.dataset.columnId = index === 0 ? 'name' : index === 162 ? 'custom_derived_metrics:77' : `fixture_${index}`;
            row.textContent = index === 0 ? 'Campaign' : index === 162 ? 'Hook Rate' : `Metric ${index + 1}`;
            if (index === 162) row.dataset.formula = '3-second video plays / Impressions';
            return row;
          }));
        };
        let delayedWindow = false;
        let waitingForWindow = false;
        pane.addEventListener('scroll', () => {
          if (waitingForWindow) return;
          if (delayedWindow || pane.scrollTop < 490) render();
          else {
            delayedWindow = true;
            waitingForWindow = true;
            list.setAttribute('aria-busy', 'true');
            list.replaceChildren();
            const height = list.style.height;
            list.style.height = `${163 * 24 - parseFloat(list.style.paddingTop) - parseFloat(list.style.paddingBottom)}px`;
            setTimeout(() => {
              list.style.height = height;
              render();
              list.removeAttribute('aria-busy');
              waitingForWindow = false;
            }, 650);
          }
        });
        render();
      });
      await worker.evaluate(() => chrome.storage.local.set({ adopsColumnLibraryV2: { version: 2, revision: 1, migration: [],
        categories: [{ id: 'test', name: 'Saved views' }], presets: Array.from({ length: 32 }, (_, index) => ({
          id: `preset-${index}`, category: 'test', name: `Saved view ${index + 1}`, enabled: true,
          columns: [{ id: 'name' }], origin: 'custom', levels: [],
        })) } }));
      const launcher = await page.waitForSelector('#adops-column-presets >>> .desk-launch');
      await launcher.press('Enter');
      await page.waitForSelector('#adops-column-presets >>> .reporting-desk:popover-open');
      const panelAction = (label) => page.$eval('#adops-column-presets', (host, name) => {
        const button = [...host.shadowRoot.querySelectorAll('.reporting-desk button')].find((entry) => entry.textContent === name);
        if (!button) throw new Error('No desk action ' + name);
        button.click();
      }, label);
      await panelAction('Saved');
      await page.evaluate(() => document.addEventListener('wheel', (event) => event.preventDefault(), { capture: true, passive: false }));
      const scrollRegion = await page.waitForSelector('#adops-column-presets >>> .desk-main');
      const bounds = await scrollRegion.boundingBox();
      await page.mouse.move(bounds.x + 45, bounds.y + 130);
      await page.mouse.wheel({ deltaY: 540 });
      await page.waitForFunction(() => document.querySelector('#adops-column-presets').shadowRoot.querySelector('.desk-main').scrollTop > 400);
      await scrollRegion.focus();
      await page.keyboard.press('End');
      await page.waitForFunction(() => {
        const body = document.querySelector('#adops-column-presets').shadowRoot.querySelector('.desk-main');
        return body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
      });
      if (process.argv.includes('--reporting-desk-screenshots')) {
        await scrollRegion.evaluate((element) => element.blur());
        await page.screenshot({ path: join(root, 'docs/screenshots/reporting-desk-saved.png') });
      }
      await page.click('#create');
      await page.waitForFunction(() => !document.querySelector('#adops-column-presets').shadowRoot.querySelector('.reporting-desk').matches(':popover-open'));
      const colors = await page.$eval('#adops-column-presets', (host) => ['.trigger', '.desk-launch']
        .map((selector) => getComputedStyle(host.shadowRoot.querySelector(selector)).backgroundColor));
      assert.equal(colors[0], colors[1], 'toolbar and floating buttons share one green');
      if (process.env.AMH_TRIGGER_SHOT) await page.screenshot({ path: process.env.AMH_TRIGGER_SHOT });
      const trigger = await page.waitForSelector('#adops-column-presets >>> .trigger');
      await trigger.press('Enter');
      const quick = await page.waitForSelector('#adops-column-presets >>> .capture-quick');
      assert.deepEqual(await page.$eval('#adops-column-presets >>> .rows', (element) => [
        element.firstElementChild.textContent, element.querySelector('h2').textContent,
      ]), ['Capture current column view', 'Saved views']);
      // Some accounts show no preset name on Meta's control.
      await page.$eval('#insights_table_column_preset_dropdown', (button) => { button.textContent = 'Columns'; });
      await quick.press('Enter');
      const capture = await page.waitForFunction(() => {
        const status = document.querySelector('#adops-column-presets')?.shadowRoot.querySelector('.desk-status').textContent;
        return /163 columns captured|could not be verified/.test(status) && status;
      });
      assert.match(await capture.jsonValue(), /163 columns captured/);
      const formula = await page.waitForSelector('#adops-column-presets >>> .metric-formula summary');
      assert.equal(await formula.evaluate((node) => node.title), '3-second video plays / Impressions');
      assert.equal(await formula.evaluate((node) => node.textContent), 'Custom');
      if (process.argv.includes('--column-screenshots') || process.argv.includes('--reporting-desk-screenshots')) {
        await page.screenshot({ path: join(root, 'docs/screenshots/reporting-desk.png') });
      }
      await panelAction('Save preset');
      await page.waitForFunction(() => document.querySelector('#adops-column-presets')?.shadowRoot.querySelector('.desk-status').textContent.includes('Captured view saved'));
      const saved = await worker.evaluate(async () => (await chrome.storage.local.get('adopsColumnLibraryV2')).adopsColumnLibraryV2.presets.at(-1));
      assert.equal(saved.columns.length, 163);
      assert.deepEqual(saved.columns.slice(0, 3).map(({ id }) => id), ['name', 'fixture_1', 'fixture_2']);
      assert.equal(saved.columns.at(-1).formula, '3-second video plays / Impressions');
      assert.equal(saved.columns.at(-1).id, 'custom_derived_metrics:77');
      assert.equal(await page.evaluate(() => window.nativeApplies()), 0);
      assert.equal(page.url(), base);
    });
  });
}
