
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, sep } from 'node:path';
import { readZip } from '../extension/src/lib/zip.js';

export const sourceUrl = 'https://www.facebook.com/ads/library/?q=benchmark&country=US&active_status=all';
export const fixture = `<!doctype html><title>Research benchmark</title>
<main><h1>~880 results</h1><section id="cards"></section></main>
<style>article{margin:0;height:170px}#cards{display:grid;grid-template-columns:repeat(3,1fr)}</style>
<script>
let count=0, pending=false;
function add() {
  const fragment=document.createDocumentFragment();
  for (let i=0, size=count ? 30 : 33; i<size && count<880; i++,count++) {
    const card=document.createElement('article');
    card.innerHTML='<p>Library ID: <b>'+ (4000000000+count) +'</b></p>'
      +'<div>Started running on Nov 1, 2026 Platforms</div>'
      +'<div>Platforms <span role="img" aria-label="Facebook"></span></div>'
      +'<a href="/profile.php?id=500000">Fixture shop</a><p>Sponsored</p><p>Copy '+ count +'</p>';
    fragment.append(card);
  }
  document.querySelector('#cards').append(fragment);
}
add();
addEventListener('scroll',()=>{
  if (!pending && count<880 && scrollY+innerHeight>=document.documentElement.scrollHeight-4) {
    pending=true;
    setTimeout(()=>{ add(); pending=false; }, 140);
  }
});
</script>`;

const growingFixture = fixture.replace(
  'article{margin:0;height:170px}',
  'article{margin:0;min-height:360px} article:nth-child(3n){height:490px} article:nth-child(7n){height:610px}',
).replace(
  `+'<a href="/profile.php?id=500000">Fixture shop</a><p>Sponsored</p><p>Copy '+ count +'</p>';`,
  `+'<a href="/profile.php?id=500000">Fixture shop</a><p>Sponsored</p><p>Copy '+ count +'</p>'
      +'<div>'+ Array.from({length: 16}, (_, i) => '<span aria-label="Creative control '+i+'"><i>Detail</i></span>').join('') +'</div>';`,
).replace('}, 140);', '}, [110, 270, 450][count % 7 % 3]);').replace(
  "document.querySelector('#cards').append(fragment);",
  `document.querySelector('#cards').append(fragment);
  if (count === 880) {
    const end = document.createElement('p');
    end.setAttribute('role', 'status');
    end.textContent = 'No more results';
    document.querySelector('main').append(end);
  }`,
);

const boundaryGridFixture = growingFixture
  .replaceAll('article{', '.tile{')
  .replaceAll('article:nth-child', '.tile:nth-child')
  .replace("const card=document.createElement('article');", "const card=document.createElement('div'); card.className='tile';");

export async function measureResearch({ withBrowser, startExtension, serveFixture, until, delay }, extension, { html = fixture, assets, watch, background = false, compareBoundaries = false } = {}) {
  let result;
  await withBrowser(async (browser) => {
    const { worker, id } = await startExtension(browser);
    await worker.evaluate(() => chrome.storage.session.set({ adsLibraryBuild: chrome.runtime.getManifest().version }));
    const source = await browser.newPage();
    const observer = await watch?.(source, sourceUrl);
    await serveFixture(source, html, sourceUrl, { navHost: 'https://www.facebook.com/', assets });
    const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url).id, sourceUrl);
    const cdp = await source.createCDPSession();
    await cdp.send('Performance.enable');
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
    const before = await metrics();
    const dashboard = await browser.newPage();
    const params = new URLSearchParams({ view: 'import', tab: String(tabId), source: sourceUrl, limit: '1000' });
    await dashboard.goto('chrome-extension://'+id+'/ui/analytics.html?'+params);
    await dashboard.waitForFunction(() => document.getElementById('sourceTab')?.value);
    await dashboard.evaluate(() => {
      document.getElementById('collectionDiagnostics').click();
      document.querySelector('#report button.primary').click();
    });
    if (background) {
      await source.waitForFunction(() => scrollY > 1000 && !document.hidden);
      await dashboard.bringToFront();
      await source.evaluate(() => {
        if (!document.hidden) throw new Error('The source did not become hidden.');
      });
      await delay(8500);
      await source.bringToFront();
    }
    const progress = await until(async () => {
      const value = await worker.evaluate(async (tabId) => {
        const key = 'researchProgress:'+tabId;
        return (await chrome.storage.session.get(key))[key];
      }, tabId);
      return value && value.status !== 'collecting' && value;
    }, 'benchmark terminal state', 75000);
    const after = await metrics();
    const saved = await dashboard.evaluate(async (id) => {
      const { readSession } = await import('../src/analytics/database.js');
      const data = await readSession(id);
      return { status: data.session.status, reason: data.session.reason,
        ads: data.rows.map(({ ad }) => ad) };
    }, progress.id);
    const expected = Array.from({length:880},(_,i)=>[String(4000000000+i),'Copy '+i,'Fixture shop']);
    assert.deepEqual(saved.ads.map(({id,primaryText,advertiser})=>[id,primaryText,advertiser]), expected);
    const trace = await dashboard.evaluate(async () => {
      const create = URL.createObjectURL;
      let exported;
      URL.createObjectURL = (blob) => { exported = blob.text().then(JSON.parse); return create.call(URL, blob); };
      try {
        document.querySelector('.sample-details').open = true;
        [...document.querySelectorAll('.sample-details button')]
          .find((button) => button.textContent === 'Export collection diagnostics').click();
        for (let i = 0; i < 30 && !exported; i++) await new Promise((resolve) => setTimeout(resolve, 30));
        return await exported;
      } finally { URL.createObjectURL = create; }
    });
    const lastIdMs = trace.events.filter(({kind})=>kind==='discovered').at(-1).elapsedMs;
    result = { ads:saved.ads.length, lastIdMs, finishedMs: trace.outcome.elapsedMs, status:saved.status, reason:saved.reason,
      moves:trace.outcome.moved, sourceCpuMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),
      layoutMs: Math.round((after.LayoutDuration-before.LayoutDuration)*1000), heapBytes:after.JSHeapUsedSize,
      hiddenTransitions: trace.events.filter(({kind, visible}) => kind === 'state' && visible === false).length,
      timeouts: trace.communication.filter(({event}) => event === 'timeout').map(({cause}) => cause),
      missingPlatforms: saved.ads.filter(({platforms}) => !platforms.length).length,
      missingDates: saved.ads.filter(({start}) => !start).length,
      telemetry: progress.telemetry, shadow: await observer?.compare(saved.ads, trace) };
    if (compareBoundaries) {
      const ids = expected.map(([id]) => id);
      assert.deepEqual(trace.events.filter(({kind}) => kind === 'discovered').flatMap(({ids}) => ids), ids);
      assert.deepEqual(trace.saved, ids);
      const { cardLookupMs, cardLookups, scanMs, boundaryTextReads, boundaryCacheHits } =
        trace.events.findLast(({kind}) => kind === 'reader-performance');
      Object.assign(result, { cardLookupMs, cardLookups, scanMs, boundaryTextReads, boundaryCacheHits,
        recordHash: createHash('sha256').update(JSON.stringify(saved.ads)).digest('hex'),
        heapDeltaBytes: after.JSHeapUsedSize - before.JSHeapUsedSize });
    }
  }, extension);
  return result;
}

export async function compareResearchCheckpoint(harness, { growing = false, boundaries = false } = {}) {
  const directory = mkdtempSync(resolve(tmpdir(), 'adops-phase2-baseline-'));
  const root = resolve(directory);
  try {
    const checkpoints = boundaries ? ['f2935d9'] : growing ? ['342ded8', 'f5d8812', '172bfe9'] : ['342ded8'];
    for (const checkpoint of checkpoints) {
      const archive = execFileSync('git', ['archive', '--format=zip', checkpoint, 'extension'], { cwd:harness.root });
      for (const [path, bytes] of await readZip(archive)) {
        const target = resolve(root, checkpoint, path);
        assert.ok(target.startsWith(resolve(root, checkpoint) + sep));
        mkdirSync(dirname(target), { recursive:true });
        writeFileSync(target, bytes);
      }
    }
    if (boundaries) {
      const baseline = resolve(root, 'f2935d9', 'extension');
      const options = { html: boundaryGridFixture, compareBoundaries: true };
      const trials = [];
      for (const pair of [[baseline, undefined], [undefined, baseline]]) {
        const first = await measureResearch(harness, pair[0], options);
        const second = await measureResearch(harness, pair[1], options);
        const [before, after] = pair[0] ? [first, second] : [second, first];
        assert.equal(after.recordHash, before.recordHash);
        assert.equal(after.moves, before.moves);
        assert.equal(before.status, 'exhausted');
        assert.equal(after.status, before.status);
        assert.deepEqual(before.timeouts, []);
        assert.deepEqual(after.timeouts, []);
        assert.ok(after.boundaryCacheHits > 0);
        trials.push({ before, after });
      }
      console.log('     Card-boundary benchmark '+JSON.stringify(trials));
      return;
    }
    if (growing) {
      for (const checkpoint of [...checkpoints, 'candidate']) {
        const extension = checkpoint === 'candidate' ? undefined : resolve(root, checkpoint, 'extension');
        const result = await measureResearch(harness, extension, { html: growingFixture });
        console.log('     Growing research '+checkpoint+' '+JSON.stringify(result));
        assert.equal(result.status, 'exhausted');
        assert.equal(result.hiddenTransitions, 0);
        assert.deepEqual(result.timeouts, []);
        if (checkpoint !== checkpoints[0]) {
          assert.equal(result.missingPlatforms, 0);
          assert.equal(result.missingDates, 0);
        }
      }
      const result = await measureResearch(harness, resolve(root, '172bfe9', 'extension'), { html: growingFixture, background: true });
      console.log('     Growing research with background interval '+JSON.stringify(result));
      assert.equal(result.status, 'exhausted');
      return;
    }
    const trials = [];
    for (let i=0;i<2;i+=1) {
      const baseline = await measureResearch(harness, resolve(root,'342ded8','extension'));
      const candidate = await measureResearch(harness);
      trials.push({baseline,candidate});
    }
    console.log('     Phase 2 checkpoint comparison '+JSON.stringify(trials));
    assert.ok(trials.every(({ baseline, candidate }) => baseline.ads === candidate.ads &&
      candidate.telemetry.signalRootQueries === 1 && candidate.telemetry.candidateQueries < candidate.moves));
  } finally {
    if (root.startsWith(resolve(tmpdir()) + sep + 'adops-phase2-baseline-')) rmSync(root,{recursive:true,force:true});
  }
}
