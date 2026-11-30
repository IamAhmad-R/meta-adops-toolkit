import { libraryContext, sameSearch, searchLabel } from '../core/context.js';
import { appendBatch, changeSession, createSession, runLock } from './database.js';
import { normalizeAd, validLimit } from './normalize.js';

const BATCH = 50;
const yieldToUI = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function collectFile({ input, context, limit, getStatus, onProgress }) {
  if (!validLimit(limit) || !libraryContext(context?.url)) throw new Error('Select a valid Ad Library search and collection limit.');
  if (input.context && !sameSearch(context, libraryContext(input.context))) {
    throw new Error('The source search in this file differs from the selected search.');
  }
  const id = crypto.randomUUID();
  const provenance = input.provenance;
  const source = provenance === 'rendered-card' ? 'loaded cards' :
    provenance === 'pasted-text' ? 'pasted selection' : 'supplied file';
  return navigator.locks.request(runLock(id), async () => {
    const started = Date.now();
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
      for (;;) {
        for (let offset = 0; offset < batch.length; offset += BATCH) {
          const interrupted = await getStatus();
          if (interrupted) return await stop(interrupted.status, interrupted.reason);
          const normStarted = performance.now();
          const records = batch.slice(offset, offset + BATCH)
            .map((raw) => normalizeAd(raw, provenance ||
              (raw?.page_id || raw?.ad_creative_bodies ? 'api-shaped-file' : 'user-file')))
            .filter((ad) => ad && (context.type !== 'advertiser' || ad.pageId === context.pageId));
          timings.normalizeMs += performance.now() - normStarted;
          const writing = performance.now();
          const progress = await appendBatch(id, records);
          timings.writeMs += performance.now() - writing;
          if (!progress) throw new Error('The research session is no longer accepting records.');
          session = progress.session;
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
          break;
        }
        batch = next.records;
      }
      const interrupted = await getStatus();
      if (interrupted) return await stop(interrupted.status, interrupted.reason);
      return await stop(session.count ? 'exhausted' : 'access limited', session.count
        ? provenance === 'rendered-card'
          ? endReason || 'Analyzed the ad cards made available by Meta.'
          : `End of ${source}. Some rows may have been duplicates or outside the selected advertiser.`
        : `The ${source} has no usable rows for this search. Advertiser research requires matching Page IDs.`);
    } catch (error) {
      await stop('error', 'Import interrupted by a local read or storage error. Any saved batches are retained.');
      throw error;
    }
  });
}
