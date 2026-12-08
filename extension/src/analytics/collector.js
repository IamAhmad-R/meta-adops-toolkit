import { libraryContext, sameSearch, searchLabel } from '../core/context.js';
import { appendBatch, changeSession, createSession, runLock } from './database.js';
import { normalizeAd, validLimit } from './normalize.js';

const BATCH = 50;
const yieldToUI = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function collectFile({ input, context, limit, getStatus, onProgress, onBatch }) {
  if (!validLimit(limit) || !libraryContext(context?.url)) throw new Error('Select a valid Ad Library search and collection limit.');
  if (input.context && !sameSearch(context, libraryContext(input.context))) {
    throw new Error('The source search in this file differs from the selected search.');
  }
  const id = crypto.randomUUID();
  const provenance = input.provenance;
  // The dashboard supplies the bound source URL only for a live reader. Meta
  // may include partnership ads or an alternate Page identity in that search.
  // Keep the card's own Page ID and use the verified search for membership.
  const renderedSearch = provenance === 'rendered-card' && Boolean(input.context);
  const source = provenance === 'rendered-card' ? 'loaded cards' :
    provenance === 'pasted-text' ? 'pasted selection' : 'supplied file';
  return navigator.locks.request(runLock(id), async () => {
    const started = input.startedAt ?? Date.now();
    let session = { id, context, name: searchLabel(context).slice(0, 120), limit, count: 0, advertiserIds: [],
      reportedCount: input.reportedCount, reportedCountApproximate: input.reportedCountApproximate === true,
      createdAt: started, updatedAt: started, status: 'collecting', reason: '' };
    const timings = { normalizeMs: 0, writeMs: 0 };
    const stop = async (status, reason) => {
      session = await changeSession(id, { status, reason, updatedAt: Date.now() }, true);
      await onProgress(session, [], timings);
      return session;
    };
    await createSession(session);
    try {
      await onProgress(session, [], timings);
      let batch = input.records;
      let endReason = '';
      let endStatus = 'exhausted';
      for (;;) {
        for (let offset = 0; offset < batch.length; offset += BATCH) {
          const interrupted = await getStatus();
          if (interrupted) return await stop(interrupted.status, interrupted.reason);
          if (offset === 0 && session.count + batch.length < limit) input.prepareNext?.();
          const normStarted = performance.now();
          const sourceRows = batch.slice(offset, offset + BATCH);
          const normalized = sourceRows
            .map((raw) => normalizeAd(raw, provenance ||
              (raw?.page_id || raw?.ad_creative_bodies ? 'api-shaped-file' : 'user-file'))).filter(Boolean);
          const records = context.type === 'advertiser' && !renderedSearch ?
            normalized.filter((ad) => ad.pageId === context.pageId) : normalized;
          timings.normalizeMs += performance.now() - normStarted;
          const writing = performance.now();
          const progress = await appendBatch(id, records);
          timings.writeMs += performance.now() - writing;
          if (!progress) throw new Error('The research session is no longer accepting records.');
          session = progress.session;
          if (onBatch) onBatch({
            received: sourceRows.length, normalized: normalized.length, eligible: records.length, saved: progress.added.length,
          });
          await onProgress(session, progress.added, timings);
          if (session.count === limit) {
            const interrupted = await getStatus();
            return interrupted ? await stop(interrupted.status, interrupted.reason) :
              await stop('completed', 'Requested number of unique ads reached.');
          }
          await yieldToUI();
        }
        if (!input.loadMore) break;
        const interrupted = await getStatus();
        if (interrupted) return await stop(interrupted.status, interrupted.reason);
        const next = await input.loadMore();
        if (next.reason) {
          endReason = next.reason;
          endStatus = next.status || 'exhausted';
          break;
        }
        if (session.reportedCount == null && Number.isSafeInteger(next.reportedCount)) {
          session = await changeSession(id, { reportedCount: next.reportedCount,
            reportedCountApproximate: next.reportedCountApproximate === true }, true);
        }
        batch = next.records;
      }
      const interrupted = await getStatus();
      if (interrupted) return await stop(interrupted.status, interrupted.reason);
      if (endReason) return await stop(endStatus, endReason);
      if (!session.count) return await stop('access limited',
        `The ${source} has no usable rows for this search. Advertiser research requires matching Page IDs.`);
      return await stop(endStatus, provenance === 'rendered-card' ? 'Analyzed the available ad cards.' :
        `End of ${source}. Some rows may have been duplicates or outside the selected advertiser.`);
    } catch (error) {
      await stop('error', 'Import interrupted by a local read or storage error. Any saved batches are retained.');
      throw error;
    }
  });
}
