
import assert from 'node:assert/strict';
import { calendarDate, textKey } from '../extension/src/analytics/normalize.js';
import { fixture, measureResearch, sourceUrl } from './research-performance.mjs';

const prefix = '/ads/library/research-shadow-fixture-';
const dates = (value) => typeof value === 'number' && Number.isFinite(value) &&
  Math.abs(value) <= 8640000000000 ? calendarDate(new Date(value * 1000).toISOString()) : calendarDate(value);

// Development-only observer. The fixture owns the response schema and the URL allowlist.
function observe(page, source, allowed) {
  const origin = new URL(source).origin;
  const records = new Map();
  const work = new Set();
  const endSignals = [];
  const startHeap = process.memoryUsage().heapUsed;
  let peakHeap = startHeap;
  let cpuMicros = 0;
  let bytes = 0;
  let skipped = 0;
  let responses = 0;
  const read = async (response) => {
    const body = await response.buffer();
    if (body.length > 256 * 1024) { skipped += 1; return; }
    const start = process.cpuUsage();
    try {
      const payload = JSON.parse(body.toString('utf8'));
      if (!Array.isArray(payload.data?.nodes)) return;
      const receivedAt = Date.now();
      responses += 1;
      bytes += body.length;
      if (payload.data.page_info?.has_next_page === false) endSignals.push(receivedAt);
      for (const node of payload.data.nodes) {
        const members = Array.isArray(node.collated_results) ? node.collated_results : [];
        for (const ad of members) {
          if (!/^\d{3,30}$/.test(ad.ad_archive_id || '') || records.has(ad.ad_archive_id) || records.size >= 1000) continue;
          records.set(ad.ad_archive_id, { receivedAt, start: dates(ad.start_date),
            platforms: Array.isArray(ad.publisher_platforms) ? ad.publisher_platforms.filter(x => ['facebook','instagram'].includes(x)) : [],
            repetition: Number.isSafeInteger(node.collation_count) ? node.collation_count : null,
            headline: textKey(typeof ad.snapshot?.title === 'string' ? ad.snapshot.title.slice(0,300) : ''),
          });
        }
      }
    } finally {
      const cpu = process.cpuUsage(start);
      cpuMicros += cpu.user + cpu.system;
      peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed);
    }
  };
  const listener = (response) => {
    const request = response.request();
    const length = Number(response.headers()['content-length']);
    if (request.frame() !== page.mainFrame() || request.frame()?.url() !== source ||
        !['fetch','xhr'].includes(request.resourceType()) || !response.ok() ||
        !response.url().startsWith(origin + prefix) || !allowed.has(response.url())) return;
    if (work.size >= 2 || !Number.isSafeInteger(length) || length <= 0 || length > 256 * 1024) {
      skipped += 1;
      return;
    }
    const task = read(response).catch(() => skipped++).finally(() => work.delete(task));
    work.add(task);
  };
  page.on('response', listener);
  return {
    async compare(ads, trace) {
      page.off('response', listener);
      await Promise.all(work);
      const dom = new Set(ads.map(({id})=>id));
      const domAt = new Map(trace.events.filter(e=>e.kind==='discovered').flatMap(({elapsedMs,ids})=>
        ids.map(id=>[id,trace.started+elapsedMs])));
      const lead = [...records].flatMap(([id, item]) => domAt.has(id) ? [domAt.get(id)-item.receivedAt] : []).sort((a,b)=>a-b);
      const fields = Object.fromEntries(['start','platforms','repetition','headline'].map(field=>{
        const has = (value) => Array.isArray(value) ? value.length > 0 : Boolean(value);
        const present = ads.filter(ad=>has(ad[field])).length;
        const matches = ads.filter(ad=>records.has(ad.id) && has(ad[field]) && has(records.get(ad.id)[field]) &&
          JSON.stringify(ad[field]) === JSON.stringify(records.get(ad.id)[field])).length;
        return [field,{ dom:present, response:[...records.values()].filter(ad=>has(ad[field])).length, exactMatches:matches }];
      }));
      return { responses, skipped, bytes, responseIds:records.size, domOnly:ads.filter(({id})=>!records.has(id)).length,
        responseOnly:[...records.keys()].filter(id=>!dom.has(id)).length,
        medianResponseLeadMs:lead[Math.floor(lead.length/2)] ?? null,
        earlierIds:lead.filter(ms=>ms>0).length, fields, explicitResponseEnds:endSignals.length,
        cpuMs:cpuMicros/1000, sampledHeapIncreaseBytes:peakHeap-startHeap };
    },
  };
}

export async function compareResearchShadow(harness) {
  const assets = {};
  let next = 0;
  while (next < 880) {
    const index = Object.keys(assets).length;
    const records = Array.from({length: Math.min(next ? 30 : 33, 880-next)},(_,i)=>({
      ad_archive_id: String(4000000000+next+i), start_date: 1793491200,
      publisher_platforms: ['facebook','instagram'], snapshot: { title: 'Headline ' + (next+i) },
    }));
    next += records.length;
    const address = new URL(prefix+index+'.json',sourceUrl).href;
    const body = JSON.stringify({data:{ nodes:records.map(ad=>({collected_results:[],collated_results:[ad],collation_count:2})),
      page_info:{has_next_page:next<880}}});
    assets[address] = { contentType:'application/json', body, headers:{ 'content-length':String(Buffer.byteLength(body)) } };
  }
  const html = fixture.replace('let count=0, pending=false;', 'let count=0, pending=false, batch=0;')
    .replace('add();', "async function nativeBatch() { await fetch('" + prefix + "'+batch+++'.json'); await new Promise(r=>setTimeout(r,180)); add(); }\nnativeBatch();")
    .replace("if (!pending && count<880", "if (!pending && count>0 && count<880")
    .replace('setTimeout(()=>{ add(); pending=false; }, 140);', 'setTimeout(async ()=>{ await nativeBatch(); pending=false; }, 140);');
  const off = await measureResearch(harness, undefined, { html, assets });
  const on = await measureResearch(harness, undefined, { html, assets,
    watch:(page,url)=>observe(page,url,new Set(Object.keys(assets))) });
  assert.equal(on.shadow.responses, Object.keys(assets).length);
  assert.equal(on.shadow.responseIds, 880);
  assert.equal(on.shadow.responseOnly+on.shadow.domOnly, 0);
  assert.ok(on.shadow.earlierIds > 800);
  assert.equal(on.shadow.explicitResponseEnds, 1);
  console.log('     Research shadow comparison '+JSON.stringify({ off, on }));
}
