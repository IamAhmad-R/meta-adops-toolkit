const MAX_RUN_MS = 360000;
const MIN_IDLE_MS = 12000;
const MAX_IDLE_MS = 30000;

export function collectionClock(started = performance.now()) {
  let lastProgress = started;
  let batchMs = 4000;
  return {
    progressed(now, elapsed) {
      lastProgress = now;
      batchMs = batchMs * 0.75 + Math.max(0, elapsed) * 0.25;
    },
    activity(now) { lastProgress = now; },
    next(now, waitingForSource = false) {
      const elapsed = now - started;
      const runLeft = MAX_RUN_MS - elapsed;
      const idleLeft = waitingForSource ? Infinity :
        Math.min(MAX_IDLE_MS, Math.max(MIN_IDLE_MS, batchMs * 4)) - (now - lastProgress);
      if (runLeft < 250) return { status: 'partial', reason: 'Safety deadline reached. Saved ads are available.' };
      if (idleLeft < 250) return { cause: 'idle', status: 'partial', reason: 'Source stalled. Meta did not render any more readable ads.' };
      return { waitMs: Math.floor(Math.min(runLeft, idleLeft, Math.max(3000, Math.min(8000, batchMs * 1.5)))) };
    },
  };
}

const WATCHDOG_MS = 7500;
const RESPONSE_GRACE_MS = 8000;
const MAX_RECONNECTS = 2;

export function connectLibrary(tabId, url, limit, onDiagnostic) {
  const sessionId = crypto.randomUUID();
  const hardDeadline = performance.now() + MAX_RUN_MS;
  let port;
  let pending;
  let closed = false;
  let initialized = false;
  let sequence = 0;
  let lastMessageAt = null;
  let lastHeartbeatAt = null;
  let delayTimer;
  let endDelay;
  let sourceVisible;

  function record(kind, details = {}) {
    onDiagnostic?.({ kind: 'communication', event: kind, sessionId, at: Date.now(),
      lastMessageAt, lastHeartbeatAt, ...details });
  }

  function settle(result) {
    if (!pending) return;
    const { complete, deadline, watchdog, message } = pending;
    pending = undefined;
    clearTimeout(deadline);
    clearTimeout(watchdog);
    record('request-complete', { request: message.requestId, state: result.state, cause: result.cause });
    complete(result);
  }

  function detach(notify = false) {
    const current = port;
    port = undefined;
    if (!current) return;
    try {
      if (notify) current.postMessage({ action: 'stop' });
    } catch { /* Channel was already closed. */ }
    try { current.disconnect(); } catch { /* The transport may already be gone. */ }
  }

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(delayTimer);
    endDelay?.();
    settle({ state: 'disconnected', cause: 'cancelled' });
    detach(true);
  }

  function connect(resume) {
    const channel = chrome.tabs.connect(tabId, { name: 'research:cards', frameId: 0 });
    port = channel;
    channel.onMessage.addListener((message) => {
      if (channel !== port) return;
      lastMessageAt = Date.now();
      if (message.type === 'diagnostic') {
        onDiagnostic?.(message);
        return;
      }
      if (!pending) return;
      const requestMatches = message.requestId === pending.message.requestId;
      const ready = message.state === 'ready' && pending.message.action === 'initialize';
      if ((requestMatches || ready) && typeof message.visible === 'boolean') sourceVisible = message.visible;
      if (message.state === 'heartbeat' && message.requestId === pending.message.requestId) {
        lastHeartbeatAt = lastMessageAt;
        pending.silent = false;
        armWatchdog(pending);
        record('heartbeat', { request: message.requestId });
      } else if (ready) {
        initialized = true;
        settle(message);
      } else if (requestMatches || ['changed', 'session-lost', 'reader-error'].includes(message.state)) {
        settle(message);
      }
    });
    channel.onDisconnect.addListener(() => {
      const hadRuntimeError = Boolean(chrome.runtime.lastError);
      if (channel !== port) return;
      port = undefined;
      record('channel-disconnected', { runtimeError: hadRuntimeError });
      settle({ state: 'disconnected', cause: 'channel-disconnected' });
    });
    return send({ action: 'initialize', requestId: 0, url, limit, sessionId, resume, diagnostics: Boolean(onDiagnostic) }, 5000);
  }

  function armWatchdog(operation) {
    clearTimeout(operation.watchdog);
    operation.watchdog = setTimeout(() => {
      if (pending !== operation) return;
      operation.silent = true;
      // A reader can miss a timer tick while its renderer is briefly paused.
      // Probe once before using the existing response deadline to reconnect.
      record('heartbeat-probe', { request: operation.message.requestId, visible: sourceVisible });
      try {
        port.postMessage({ action: 'probe', requestId: operation.message.requestId });
      } catch {
        expire('send-error', WATCHDOG_MS);
      }
    }, WATCHDOG_MS);
  }

  function expire(cause, durationMs) {
    record('timeout', { cause, durationMs, request: pending?.message.requestId });
    settle({ state: 'disconnected', cause });
    detach();
  }

  function send(message, timeout) {
    return new Promise((complete) => {
      if (closed || !port) return complete({ state: 'disconnected', cause: closed ? 'cancelled' : 'channel-disconnected' });
      const remaining = hardDeadline - performance.now();
      if (remaining <= 0) return complete({ state: 'safety-deadline' });
      if (remaining < timeout) {
        pending = { message, complete, deadline: setTimeout(() => {
          settle({ state: 'safety-deadline' });
          detach(true);
        }, remaining) };
      } else pending = { message, complete, deadline: setTimeout(() => expire(
        message.action === 'initialize' ? 'initialization-timeout' :
          pending?.silent ? 'heartbeat-timeout' : 'response-timeout', timeout), timeout) };
      record('request-start', { request: message.requestId, action: message.action, timeoutMs: timeout });
      if (message.action === 'next') armWatchdog(pending);
      try {
        port.postMessage(message);
      } catch (error) {
        record('send-error', { exception: error instanceof TypeError ? 'TypeError' : 'Error',
          message: 'Could not send a message to the source tab.' });
        settle({ state: 'disconnected', cause: 'send-error' });
        detach();
      }
    });
  }

  async function open(resume) {
    try {
      return await connect(resume);
    } catch (error) {
      record('connection-error', { exception: error instanceof TypeError ? 'TypeError' : 'Error',
        message: 'Could not open the source tab message channel.' });
      detach();
      return { state: 'disconnected', cause: 'connection-error' };
    }
  }

  async function waitForSource() {
    const tabs = chrome.tabs;
    if (!tabs.get || !tabs.onActivated || !tabs.onUpdated) return;
    const tab = await tabs.get(tabId).catch(() => null);
    if (closed || !tab || tab.discarded || (tab.active && !tab.frozen)) return;
    record('source-resume-wait', { visible: sourceVisible, frozen: tab.frozen === true });
    await new Promise((resolve) => {
      const activated = (event) => { if (event.tabId === tabId) finish(); };
      const updated = (id, change) => {
        if (id === tabId && (change.frozen === false || change.discarded === true)) finish();
      };
      function finish() {
        if (endDelay !== finish) return;
        clearTimeout(delayTimer);
        tabs.onActivated.removeListener(activated);
        tabs.onUpdated.removeListener(updated);
        endDelay = undefined;
        resolve();
      }
      endDelay = finish;
      tabs.onActivated.addListener(activated);
      tabs.onUpdated.addListener(updated);
      delayTimer = setTimeout(finish, Math.max(0, hardDeadline - performance.now()));
      // The user may have returned before we installed the event listeners.
      tabs.get(tabId).then((current) => {
        if (current.active && !current.frozen || current.discarded) finish();
      }).catch(finish);
    });
  }

  return {
    ready: open(false),
    async next(waitMs, retry) {
      const message = { action: 'next', requestId: ++sequence, waitMs, retry };
      let result = await send(message, waitMs + RESPONSE_GRACE_MS);
      for (let attempt = 1; attempt <= MAX_RECONNECTS && result.state === 'disconnected' && !closed; attempt += 1) {
        if (attempt > 1) await waitForSource();
        if (closed) break;
        if (performance.now() >= hardDeadline) return { state: 'safety-deadline' };
        record('reconnect-start', { attempt, request: message.requestId, cause: result.cause });
        await new Promise((resolve) => {
          endDelay = resolve;
          delayTimer = setTimeout(resolve, attempt * 250);
        });
        endDelay = undefined;
        if (closed) break;
        result = await open(initialized);
        record('reconnect-result', { attempt, request: message.requestId, state: result.state, cause: result.cause });
        if (result.state === 'ready') result = await send(message, waitMs + RESPONSE_GRACE_MS);
      }
      return result;
    },
    get waitingForSource() { return sourceVisible === false; },
    close,
  };
}

export function collectionDiagnostics(limit) {
  const version = chrome.runtime.getManifest().version;
  const files = ['src/content/research-snapshot.js', 'src/analytics/live-collection.js',
    'src/analytics/collector.js', 'ui/analytics.js'];
  const fingerprint = Promise.all(files.map(async (path) => (await fetch(chrome.runtime.getURL(path))).text()))
    .then((sources) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(sources))))
    .then((bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join(''))
    .catch(() => null);
  const started = Date.now();
  const events = [];
  const saved = [];
  const communication = [];
  return {
    session: null,
    record(event) {
      const log = event.kind === 'communication' ? communication : events;
      if (log.length < 1800) log.push(event);
    },
    save(added) { for (const { ad } of added) if (/^\d{3,30}$/.test(ad.id)) saved.push(ad.id); },
    stop(status, reason, timing) {
      const scrolls = events.filter(({ kind }) => kind === 'scroll');
      this.outcome = { status, reason, elapsedMs: Date.now() - started,
        attemptedMoves: Math.max(timing?.attempts ?? 0, scrolls.length),
        moved: Math.max(timing?.steps ?? 0, scrolls.filter(({ moved }) => moved).length),
        recoveries: Math.max(timing?.recoveries ?? 0, events.filter(({ kind, to }) => kind === 'state' && to === 'recover').length) };
      if (timing?.adaptiveReasons) {
        const reasons = timing.adaptiveReasons;
        const attempts = Object.values(reasons).reduce((total, count) => total + count, 0);
        this.outcome.adaptiveAdvancement = { attempts, eligible: reasons.eligible ?? 0,
          eligiblePercent: attempts ? ((reasons.eligible ?? 0) / attempts) * 100 : null,
          moved: timing.verifiedSteps, reasons };
      }
    },
    async report() {
      return { schema: 2, build: { version, sha256: await fingerprint }, started, limit, events, saved, communication,
        outcome: this.outcome };
    },
  };
}
