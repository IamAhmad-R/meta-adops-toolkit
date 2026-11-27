// English accessibility profile, NOT yet validated against a live Meta account.
// Deliberately no generated CSS classes, React internals, Graph writes, or
// fallback clicks. Missing/ambiguous evidence is a stop, not permission to guess.
(() => {
  const { requireThat } = globalThis.AMHDraft;
  const PROFILE = Object.freeze({
    duplicateDialog: /^Duplicate ad set$/i,
    editor: /^Ad editor$/i,
    draft: /^(In draft|Unpublished)$/i,
    saved: /^(All edits saved|All changes saved)$/i,
    forbidden: /\b(publish|activate|delete|discard|turn on)\b/i,
  });
  function fail(message) {
    const error = new Error(message);
    error.draftSafe = true;
    throw error;
  }
  const visible = (el) => el.isConnected && el.getClientRects().length > 0 &&
    !el.closest('[hidden], [aria-hidden="true"]');
  function name(el) {
    const labelled = el.getAttribute('aria-labelledby');
    if (labelled) return labelled.split(/\s+/).map((key) =>
      el.ownerDocument.getElementById(key)?.textContent || '').join(' ').trim();
    return (el.getAttribute('aria-label') ||
      (el.labels?.length ? [...el.labels].map((label) => {
        const copy = label.cloneNode(true);
        copy.querySelectorAll('input, select, textarea, button').forEach((control) => control.remove());
        return copy.textContent;
      }).join(' ') : '') ||
      el.textContent || '').trim();
  }
  const selectors = {
    button: 'button, [role="button"]', dialog: '[role="dialog"], dialog[open]',
    region: '[role="region"]', radio: 'input[type="radio"], [role="radio"]',
    combobox: 'select, [role="combobox"]', option: 'option, [role="option"]',
    spinbutton: 'input[type="number"], [role="spinbutton"]',
    textbox: 'input:not([type]), input[type="text"], textarea, [role="textbox"]',
    row: '[role="row"], [role="treeitem"]', status: '[role="status"]',
  };
  function findAll(root, role, label) {
    return [...root.querySelectorAll(selectors[role])].filter((el) => visible(el) && label.test(name(el)));
  }
  function unique(root, role, label) {
    const matches = findAll(root, role, label);
    if (matches.length > 1) fail(`Unexpected UI: more than one ${role} matches ${label}.`);
    return matches[0] || null;
  }
  async function waitFor(read, { guard = () => {}, timeout = 12000, label = 'UI transition' } = {}) {
    const started = Date.now();
    while (true) {
      guard();
      const value = read();
      if (value) return value;
      if (Date.now() - started >= timeout) fail(`Timed out waiting for ${label}. No further actions were taken.`);
      // Poll a condition, not a guessed delay between clicks. Also works for
      // pushState-only transitions which a MutationObserver alone would miss.
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  function guardedClick(el, allowed, guard) {
    guard();
    if (!el || !visible(el) || el.disabled || el.getAttribute('aria-disabled') === 'true') {
      fail('The expected control is unavailable.');
    }
    if (PROFILE.forbidden.test(name(el)) || !allowed.test(name(el))) {
      fail('Refused a publishing, activation, or unexpected control.');
    }
    el.click();
  }
  function setValue(el, value, guard) {
    guard();
    if (!el || !visible(el) || el.disabled || el.readOnly) fail('The input is unavailable.');
    const win = el.ownerDocument.defaultView;
    if (el.isContentEditable) {
      el.focus();
      el.textContent = value;
      el.dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
      el.dispatchEvent(new win.Event('change', { bubbles: true }));
      if ((el.textContent || '') !== value) fail('The input did not accept the intended value.');
      return;
    }
    const prototype = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (!setter) fail('This input type is unsupported.');
    el.focus();
    setter.call(el, value);
    el.dispatchEvent(new win.Event('input', { bubbles: true }));
    el.dispatchEvent(new win.Event('change', { bubbles: true }));
    if (el.value !== value) fail('The input did not accept the intended value.');
  }
  function setInput(el, value, guard) {
    guard();
    if (!el || !visible(el) || el.disabled || el.readOnly ||
      !/^(Number of copies|Post ID)$/i.test(name(el))) fail('Refused an unexpected input.');
    setValue(el, value, guard);
  }
  function deepAll(root, selector) {
    const found = [...root.querySelectorAll(selector)];
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) found.push(...deepAll(el.shadowRoot, selector));
    }
    return found;
  }
  function params(url) {
    try {
      const parsed = new URL(url, location.href);
      if (!/(^|\.)facebook\.com$/.test(parsed.hostname) || !parsed.pathname.includes('adsmanager')) return null;
      return parsed.searchParams;
    } catch { return null; }
  }
  function idsFromLink(link) {
    const p = params(link.href);
    if (!p) return null;
    const value = { accountId: p.get('act'), campaignId: p.get('selected_campaign_ids'),
      adsetId: p.get('selected_adset_ids'),
      id: p.get('selected_ad_ids') || p.get('ad_id') || p.get('adId') };
    if (!value.adsetId && !value.campaignId && !value.id) return null;
    if (value.adsetId && !/^\d+$/.test(value.adsetId)) return null;
    if (value.campaignId && !/^\d+$/.test(value.campaignId)) return null;
    if (value.id && !/^\d+$/.test(value.id)) return null;
    return value;
  }
  function hasDraftStatus(root) {
    if (findAll(root, 'status', PROFILE.draft).length === 1) return true;
    // Some editor layouts use plain text instead of role="status".
    return [...root.querySelectorAll('span, div, p')].some((el) =>
      el.children.length === 0 && visible(el) && /^(in draft|unpublished)$/i.test((el.textContent || '').trim()));
  }
  function rowSelected(row) {
    if (row.getAttribute('aria-selected') === 'true') return true;
    return Boolean(row.querySelector('input[type="checkbox"]:checked, input[type="radio"]:checked, [role="checkbox"][aria-checked="true"], [role="radio"][aria-checked="true"]'));
  }
  function postEvidence(root) {
    const stories = new Set();
    for (const link of root.querySelectorAll('a[href]')) {
      if (!visible(link)) continue;
      let url;
      try { url = new URL(link.href); } catch { continue; }
      if (!/(^|\.)facebook\.com$/.test(url.hostname)) continue;
      const path = url.pathname.match(/^\/(\d+)\/posts\/(\d+)\/?$/);
      if (path) stories.add(`${path[1]}_${path[2]}`);
      const page = url.searchParams.get('id');
      const story = url.searchParams.get('story_fbid');
      if (/^\d+$/.test(page || '') && /^\d+$/.test(story || '')) stories.add(`${page}_${story}`);
    }
    if (stories.size !== 1) return null;
    const storyId = [...stories][0];
    return { storyId, pageId: storyId.split('_')[0] };
  }

  class AdsManagerUI {
    constructor(root = document) {
      this.root = root;
      this.guard = () => {};
      this.stage = 'source';
      this.expectedAd = null;
      this.draft = null;
      this.clickedDuplicate = false;
      this.expectedRow = null;
      this.changed = new Set();
      this.savingObserved = new Set();
      this.currentMode = false;
    }
    check() {
      this.stopGuard();
      const p = params(location.href);
      if (!p) fail('The Ads Manager URL could not be read.');
      const account = p.get('act');
      if (account && account !== this.source.accountId) {
        fail(`The selected ad account changed (${account}).`);
      }
      if (this.stage === 'source') {
        const adset = p.get('selected_adset_ids');
        if (adset && adset !== this.source.adsetId) fail(`The selected ad set changed (${adset}).`);
        if (p.get('selected_ad_ids')) {
          fail('The Ads table selection is active. Clear the selected ads, then select only the source ad set.');
        }
      }
      if (this.stage === 'discover') {
        const selected = p.get('selected_adset_ids');
        const allowed = this.draft ? [this.source.adsetId, this.draft.adsetId] : [this.source.adsetId,
          ...this.records().filter((row) => !row.id && row.unpublished).map((row) => row.adsetId)];
        const campaign = p.get('selected_campaign_ids');
        if (selected && !allowed.includes(selected)) {
          fail('Unexpected account, campaign or ad-set selection during duplication.');
        }
        if (campaign && campaign !== this.source.campaignId) {
          fail('Unexpected account, campaign or ad-set selection during duplication.');
        }
      }
      if (this.stage === 'draft') {
        if (p.get('selected_adset_ids') !== this.draft.adsetId ||
          p.get('selected_campaign_ids') !== this.source.campaignId ||
          (this.expectedAd && p.get('selected_ad_ids') !== this.expectedAd)) {
          fail('The draft selection changed. No further edits were made.');
        }
        const editor = unique(this.root, 'region', PROFILE.editor);
        if (!editor || !hasDraftStatus(editor) || !this.editorIdentity(editor, this.expectedAd)) {
          fail('The current ad is no longer a verified unpublished draft.');
        }
        if (this.expectedRow && !this.pageMatches(editor, this.expectedRow)) {
          fail('The draft Page identity changed. No further edits were made.');
        }
      }
    }
    async control(root, role, label) {
      return waitFor(() => unique(root, role, label), { guard: this.guard, label: `${role} ${label}` });
    }
    // Ads Manager can render more than one Duplicate control (toolbar plus a
    // row or sticky action). Prefer the enabled toolbar action; both are the
    // same native dialog, but the toolbar one is scoped to the selection.
    duplicateControl() {
      const all = findAll(this.root, 'button', /^Duplicate$/i);
      if (!all.length) fail('No Duplicate control is visible. Select the source ad set first.');
      const enabled = all.filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true');
      const pool = enabled.length ? enabled : all;
      const toolbar = pool.filter((el) => el.closest('[role="toolbar"]'));
      if (toolbar.length) return toolbar[0];
      const outsideRows = pool.filter((el) => !el.closest('[role="row"], [role="treeitem"], [role="menu"]'));
      if (outsideRows.length) return outsideRows[0];
      const withDialog = pool.filter((el) => el.getAttribute('aria-haspopup') === 'dialog');
      if (withDialog.length) return withDialog[0];
      fail('Only Duplicate controls inside row menus are visible. Close the row menu and use the table toolbar.');
    }
    async click(root, role, label) {
      const el = await this.control(root, role, label);
      guardedClick(el, label, this.guard);
      return el;
    }
    records() {
      const records = new Map();
      for (const link of this.root.querySelectorAll('a[href]')) {
        if (!visible(link)) continue;
        const record = idsFromLink(link);
        if (!record?.adsetId) continue;
        if (record.accountId && record.accountId !== this.source.accountId) continue;
        const row = link.closest(selectors.row);
        if (!row || !visible(row)) continue;
        const key = `${record.adsetId}:${record.id || ''}`;
        if (records.has(key) && records.get(key).row !== row) fail('Ambiguous entity rows in Ads Manager.');
        records.set(key, { ...record, link, row, unpublished: hasDraftStatus(row) });
      }
      return [...records.values()];
    }
    // Campaign IDs may live on a group header rather than the ad-set row link.
    campaignOf(rowEl, adsetId) {
      for (let el = rowEl; el && el !== this.root; el = el.parentElement) {
        const links = [...el.querySelectorAll('a[href]')].map(idsFromLink).filter(Boolean);
        const campaigns = [...new Set(links.filter((r) => r.campaignId && !r.adsetId).map((r) => r.campaignId))];
        if (campaigns.length > 1) return null;
        if (campaigns.length === 1 && links.some((r) => r.adsetId === adsetId)) return campaigns[0];
      }
      return null;
    }
    async preflight(source, stopGuard) {
      this.source = source;
      this.stopGuard = stopGuard;
      this.guard = () => this.check();
      this.stage = 'source';
      this.check();
      if (findAll(this.root, 'dialog', /.*/).length) fail('Close the open Ads Manager dialog before starting.');
      // The captured URL already proved exactly one ad-set ID. Row selection
      // semantics vary (checkbox in a sticky column, aria-selected, or neither),
      // so they are corroboration, not a requirement.
      const selected = [...this.root.querySelectorAll('[role="row"], [role="treeitem"]')]
        .filter((row) => visible(row) && rowSelected(row));
      if (selected.length > 1) fail('Several rows are selected. Select only the source ad set.');
      if (selected.length === 1) {
        const links = [...selected[0].querySelectorAll('a[href]')]
          .map(idsFromLink)
          .filter((row) => row && !row.id && row.adsetId === source.adsetId &&
            (!row.accountId || row.accountId === source.accountId));
        if (!links.length) fail('The selected row is not the source ad set. Clear the selection and select only it.');
        const campaignId = links[0].campaignId || this.campaignOf(selected[0], source.adsetId);
        if (campaignId && campaignId !== source.campaignId) {
          fail(`The selected row is in campaign ${campaignId}, not ${source.campaignId}.`);
        }
      }
      this.baseline = new Set(this.records().map((row) => row.id || row.adsetId));
      const trigger = this.duplicateControl();
      if (trigger.disabled || trigger.getAttribute('aria-disabled') === 'true') {
        fail('The Duplicate control is not enabled. Select the source ad set first.');
      }
    }
    newDraftRow(source) {
      const rows = this.records().filter((row) => !row.id && row.unpublished &&
        row.adsetId !== source.adsetId && !this.baseline.has(row.adsetId));
      if (rows.length > 1) fail('More than one new draft ad set appeared; inspect them manually.');
      return rows[0] || null;
    }
    findAdRow(name) {
      const key = globalThis.AMHDraft.normalizeAdName(name);
      if (!key) return null;
      const links = [...this.root.querySelectorAll('a[href], [role="link"]')].filter(visible)
        .filter((link) => globalThis.AMHDraft.normalizeAdName(
          link.getAttribute('aria-label') || link.textContent) === key);
      const byRow = new Map();
      for (const link of links) {
        const row = link.closest(selectors.row);
        if (row && visible(row)) byRow.set(row, link);
      }
      // Prefer a link scoped to the copied ad set when it exposes one.
      const scoped = [...byRow.entries()].filter(([, link]) => {
        const record = idsFromLink(link);
        return !record?.adsetId || record.adsetId === this.draft?.adsetId;
      });
      if (scoped.length === 1) return scoped[0];
      if (byRow.size === 1) return [...byRow.entries()][0];
      if (scoped.length > 1) {
        const drafts = scoped.filter(([row]) => hasDraftStatus(row));
        if (drafts.length === 1) return drafts[0];
        fail(`More than one visible ad is named “${name}”.`);
      }
      // Only exact name cells count here; substring matching catches parent
      // rows, previews and the source table too.
      const rows = [...this.root.querySelectorAll(selectors.row)].filter((row) => {
        if (!visible(row)) return false;
        const cells = row.querySelectorAll('[role="gridcell"], td, [role="cell"]');
        return [...cells].some((cell) => globalThis.AMHDraft.normalizeAdName(cell.textContent) === key) ||
          [...row.querySelectorAll('span, div')].some((el) =>
            el.children.length === 0 && globalThis.AMHDraft.normalizeAdName(el.textContent) === key);
      });
      const drafts = rows.filter((row) => hasDraftStatus(row));
      const pool = drafts.length === 1 ? drafts : rows;
      if (pool.length > 1) fail(`More than one visible row contains the ad name “${name}”.`);
      if (pool.length === 1) {
        const link = pool[0].querySelector('a[href], [role="link"]');
        return [pool[0], link || pool[0]];
      }
      return null;
    }
    openAdName(adId, names = []) {
      const wanted = new Set(names
        .map((name) => globalThis.AMHDraft.normalizeAdName(name))
        .filter(Boolean));
      if (!wanted.size) return null;
      const matches = [...this.root.querySelectorAll('a[href]')].filter(visible)
        .map((link) => ({ link, rec: idsFromLink(link) }))
        .filter(({ rec }) => rec?.id === adId);
      for (const { link } of matches) {
        const name = (link.getAttribute('aria-label') || link.textContent || '').replace(/\s+/g, ' ').trim();
        const key = globalThis.AMHDraft.normalizeAdName(name);
        // Campaign/ad-set links also carry selected_ad_ids; only an ad-level
        // link whose name matches the captured source ads is the open ad.
        if (key && (wanted.has(key) || [...wanted].some((want) => key.startsWith(want)))) return name;
      }
      return null;
    }
    attachCheck(snapshot) {
      const p = params(snapshot.pageUrl || location.href);
      if (!p) fail('The Ads Manager URL could not be read.');
      const account = p.get('act');
      if (account && account !== snapshot.accountId) fail(`The selected ad account changed (${account}).`);
      const adsetId = p.get('selected_adset_ids');
      if (this.draft?.adsetId && adsetId && adsetId !== this.draft.adsetId) {
        fail('The selected ad set changed. No further edits were made.');
      }
      if (this.expectedAd && p.get('selected_ad_ids') !== this.expectedAd) {
        fail('The selected ad changed. No further edits were made.');
      }
      if (this.currentMode) {
        if (!this.setupControl()) fail('The Setup control is no longer visible. No further edits were made.');
        return;
      }
      const editor = unique(this.root, 'region', PROFILE.editor);
      if (editor && !hasDraftStatus(editor)) fail('The current ad is not an unpublished draft.');
    }
    async attachSelection(snapshot) {
      this.source = snapshot;
      this.stopGuard = () => {};
      this.guard = () => this.attachCheck(snapshot);
      this.stage = 'attach';
      const p = params(snapshot.pageUrl || location.href);
      if (!p) fail('The Ads Manager URL could not be read.');
      const ids = [...new Set((p.get('selected_ad_ids') || '').split(',').map((id) => id.trim()).filter(Boolean))];
      if (!ids.length) fail('Select the copied ads in the Ads table first.');
      // One-at-a-time mode: the user has the copied ad open; do not touch the
      // table at all. The open ad ID and its draft editor are the evidence.
      if (snapshot.current) {
        if (ids.length !== 1) fail('Open exactly one copied ad on its own, then retry.');
        const adsetId = p.get('selected_adset_ids');
        if (adsetId && !/^\d+$/.test(adsetId)) fail('The selected ad set ID is invalid.');
        if (adsetId && adsetId === snapshot.adsetId) fail('That is the source ad set. Open a copied ad in the duplicated ad set.');
        if (snapshot.rows.some((row) => row.sourceAdId === ids[0])) fail('The open ad is an original ad. Open a copied ad.');
        this.currentMode = true;
        this.draft = { accountId: snapshot.accountId, campaignId: snapshot.campaignId,
          adsetId: adsetId || null, unpublished: true, ads: [] };
        this.expectedAd = ids[0];
        this.expectedRow = snapshot.rows[0];
        this.openedIds = new Set([ids[0]]);
        this.scrollToEditorTop();
        for (let i = 0; i < 12 && !this.setupControl(); i += 1) {
          this.nudgeEditor();
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
        try {
          await waitFor(() => this.setupControl(),
            { timeout: 8000, label: 'the Setup section' });
        } catch (error) {
          if (error.draftSafe && /Timed out/.test(error.message)) {
            fail('The Setup section did not render. Scroll to the top of the ad editor and retry.');
          }
          throw error;
        }
        this.currentEditorRoot();
        this.guard();
        const row = snapshot.rows[0];
        const openName = this.openAdName(ids[0], snapshot.rows.map((entry) => entry.name));
        if (openName && row.name) {
          const openKey = globalThis.AMHDraft.normalizeAdName(openName);
          const chosenKey = globalThis.AMHDraft.normalizeAdName(row.name);
          if (openKey && chosenKey && openKey !== chosenKey) {
            fail(`The open ad is “${openName}” but you selected “${row.name}”. Pick the matching source ad.`);
          }
        }
        const hasDraftText = /\b(draft|unpublished)\b/i.test(document.body.innerText || '');
        const note = [row.note, hasDraftText ? '' : 'No draft badge was visible; verify the copied ad is unpublished.']
          .filter(Boolean).join(' ');
        return { adsetId: adsetId || null, rows: [{
          ...row,
          storyId: row.storyId || `${row.pageId}_${row.postId}`,
          draftAdsetId: adsetId || null,
          draftAdId: ids[0],
          attached: false,
          saved: false,
          note,
        }] };
      }
      const adsetId = p.get('selected_adset_ids');
      if (!/^\d+$/.test(adsetId || '')) fail('Select the copied ads inside their ad set.');
      if (adsetId === snapshot.adsetId) fail('That is the source ad set. Select the copied ads in the duplicated ad set.');
      this.draft = { accountId: snapshot.accountId, campaignId: snapshot.campaignId,
        adsetId, unpublished: true, ads: [] };
      this.expectedAd = null;
      this.expectedRow = null;
      this.openedIds = new Set();
      let missing = [];
      try {
        await waitFor(() => {
          missing = snapshot.rows.filter((row) => !this.findAdRow(row.name)).map((row) => row.name);
          return missing.length ? null : true;
        }, { guard: this.guard, timeout: 15000, label: 'the copied ads in the Ads table' });
      } catch (error) {
        if (error.draftSafe && /Timed out/.test(error.message)) {
          fail(`The Ads table did not show: ${missing.join(', ')}. ` +
            'Open the duplicated ad set’s Ads table, keep all copied ads visible, and retry.');
        }
        throw error;
      }
      return { adsetId, rows: snapshot.rows.map((row) => ({
        ...row,
        storyId: row.storyId || `${row.pageId}_${row.postId}`,
        draftAdsetId: adsetId,
        draftAdId: null,
        attached: false,
        saved: false,
      })) };
    }
    async openSelectedAd(row) {
      if (params(location.href)?.get('selected_ad_ids') === row.draftAdId) {
        this.expectedAd = row.draftAdId;
        this.guard();
        await this.editor();
        return;
      }
      const found = this.findAdRow(row.name);
      if (!found) fail(`Copied ad “${row.name}” is no longer visible in the Ads table.`);
      const [, link] = found;
      this.expectedRow = row;
      // The guard must tolerate the navigation itself; the ad identity is
      // re-established from the URL after the click.
      this.expectedAd = null;
      this.guard();
      const before = params(location.href)?.get('selected_ad_ids');
      const linkId = idsFromLink(link)?.id || null;
      link.click();
      const id = await waitFor(() => {
        const current = params(location.href)?.get('selected_ad_ids');
        if (!current || !/^\d+$/.test(current) || this.openedIds.has(current)) return null;
        return current === before ? (linkId === current ? current : null) : current;
      }, { guard: this.guard, label: 'the copied ad editor' });
      if (this.source.rows.some((original) => original.sourceAdId === id)) {
        fail('The opened ad is an original ad, not a copy. No edits were made.');
      }
      this.openedIds.add(id);
      row.draftAdId = id;
      this.expectedAd = id;
      this.guard();
      await this.editor();
    }
    async duplicate(source, beforeDuplicate) {
      if (this.clickedDuplicate) fail('Duplication was already attempted. Inspect the existing drafts.');
      const trigger = this.duplicateControl();
      // The toolbar click is the irreversible boundary whether it opens a
      // dialog or duplicates directly.
      await beforeDuplicate();
      this.guard();
      this.clickedDuplicate = true;
      guardedClick(trigger, /^Duplicate$/i, this.guard);
      // The native click may rewrite the URL and create the draft immediately.
      this.stage = 'discover';

      const outcome = await waitFor(() => {
        const dialog = unique(this.root, 'dialog', PROFILE.duplicateDialog);
        if (dialog) return { dialog };
        return this.newDraftRow(source) ? { direct: true } : null;
      }, { guard: this.guard, timeout: 8000, label: 'the Duplicate dialog or a new draft ad set' });

      if (outcome.dialog) {
        const dialog = outcome.dialog;
        // Source evidence must still be present in the scoped native dialog.
        const sourceLinks = [...dialog.querySelectorAll('a[href]')].map(idsFromLink).filter(Boolean);
        if (!sourceLinks.some((row) => row.adsetId === source.adsetId &&
          (!row.campaignId || row.campaignId === source.campaignId) &&
          (!row.accountId || row.accountId === source.accountId))) {
          fail('The Duplicate dialog does not expose a verifiable source ad-set ID.');
        }
        const original = await this.control(dialog, 'radio', /^Original campaign$/i);
        if (!(original.checked || original.getAttribute('aria-checked') === 'true')) {
          guardedClick(original, /^Original campaign$/i, this.guard);
        }
        await waitFor(() => original.checked || original.getAttribute('aria-checked') === 'true',
          { guard: this.guard, label: 'Original campaign selected' });
        const copies = await this.control(dialog, 'spinbutton', /^Number of copies$/i);
        setInput(copies, '1', this.guard);
        const confirm = await this.control(dialog, 'button', /^Duplicate$/i);
        this.guard();
        if (copies.value !== '1' || !(original.checked || original.getAttribute('aria-checked') === 'true')) {
          fail('The duplication settings changed.');
        }
        guardedClick(confirm, /^Duplicate$/i, this.guard);
      }

      this.stage = 'discover';
      this.stage = 'discover';
      const draft = await waitFor(() => {
        if (outcome.dialog && visible(outcome.dialog)) return null;
        return this.newDraftRow(source);
      }, { guard: this.guard, label: 'one new unpublished ad set' });
      const draftCampaign = draft.campaignId || this.campaignOf(draft.row, draft.adsetId);
      if (draftCampaign && draftCampaign !== source.campaignId) {
        fail('The new ad set is not in the original campaign. Nothing was attached.');
      }
      this.draft = { accountId: draft.accountId, campaignId: source.campaignId,
        adsetId: draft.adsetId, unpublished: true, ads: [] };
      // Only inspect child records belonging to this new structure.
      const children = await waitFor(() => {
        const rows = this.records().filter((row) => row.id && row.adsetId === draft.adsetId &&
          row.unpublished && !this.baseline.has(row.id) &&
          !source.rows.some((originalAd) => originalAd.sourceAdId === row.id));
        return rows.length === source.rows.length ? rows : null;
      }, { guard: this.guard, label: 'all new unpublished child ads' });
      for (const child of children) {
        await this.navigateChild(child.id);
        const editor = await this.editor();
        const evidence = postEvidence(editor);
        if (!evidence) fail('A new draft does not expose one original Facebook post link. Mapping is uncertain.');
        this.draft.ads.push({ id: child.id, adsetId: draft.adsetId, unpublished: true, ...evidence });
      }
      return this.draft;
    }
    async navigateChild(adId) {
      this.guard();
      const matches = this.records().filter((row) => row.id === adId &&
        row.adsetId === this.draft.adsetId && (!row.campaignId || row.campaignId === this.source.campaignId) &&
        row.unpublished);
      if (matches.length !== 1 || this.source.rows.some((row) => row.sourceAdId === adId)) {
        fail('Refused to open an unverified or original ad.');
      }
      const record = matches[0];
      // Links are navigational only and must point to the proven draft IDs.
      if (PROFILE.forbidden.test(name(record.link))) fail('Refused a publishing control.');
      this.guard();
      this.expectedRow = null;
      record.link.click();
      this.stage = 'discover';
      await waitFor(() => {
        const p = params(location.href);
        const editor = unique(this.root, 'region', PROFILE.editor);
        return p?.get('selected_ad_ids') === adId && p.get('selected_adset_ids') === this.draft.adsetId &&
          p.get('selected_campaign_ids') === this.source.campaignId && editor &&
          hasDraftStatus(editor) && this.editorIdentity(editor, adId);
      }, { guard: this.guard, label: 'the selected draft ad' });
      this.stage = 'draft';
      this.expectedAd = adId;
      this.guard();
      await this.editor();
    }
    editorIdentity(editor, adId) {
      return [...editor.querySelectorAll('a[href]')].filter(visible).some((link) => {
        const record = idsFromLink(link);
        return record?.id === adId && record.adsetId === this.draft.adsetId &&
          (!record.accountId || record.accountId === this.source.accountId) &&
          (!record.campaignId || record.campaignId === this.source.campaignId);
      });
    }
    scrollIntoView(el) {
      if (!el) return;
      try {
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
      } catch {
        el.scrollIntoView();
      }
    }
    scrollToCreative() {
      const markers = [...this.root.querySelectorAll('h1, h2, h3, [role="heading"], span, div')]
        .filter((el) => el.children.length === 0 && visible(el) &&
          /^creative$/i.test((el.textContent || '').trim()));
      if (markers.length) this.scrollIntoView(markers[0]);
    }
    scrollToEditorTop() {
      try { window.scrollTo(0, 0); } catch { /* ignore */ }
      for (const el of [document.scrollingElement, document.querySelector('[role="main"]'), document.querySelector('main')]) {
        if (el && typeof el.scrollTop === 'number') el.scrollTop = 0;
      }
      const creative = [...this.root.querySelectorAll('*')].find((el) =>
        el.children.length === 0 && /^creative$/i.test((el.textContent || '').trim()));
      let parent = creative?.parentElement;
      for (let i = 0; parent && i < 12; i++, parent = parent.parentElement) {
        if (parent.scrollHeight > parent.clientHeight + 100) parent.scrollTop = 0;
      }
    }
    nudgeEditor() {
      const direction = this._scrollDir || -1;
      const scrollers = [document.scrollingElement, ...this.root.querySelectorAll('*')]
        .filter((el) => el && el.scrollHeight > el.clientHeight + 100)
        .sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
      const target = scrollers[0];
      if (!target) {
        window.scrollBy(0, direction * 400);
        return;
      }
      const max = target.scrollHeight - target.clientHeight;
      const step = Math.max(250, Math.floor((target.clientHeight || innerHeight) * 0.7));
      target.scrollTop = Math.max(0, Math.min(max, target.scrollTop + direction * step));
      if (direction < 0 && target.scrollTop <= 0) this._scrollDir = 1;
      if (direction > 0 && target.scrollTop >= max - 1) this._scrollDir = -1;
      try { target.dispatchEvent(new Event('scroll', { bubbles: true })); } catch { /* ignore */ }
      try {
        target.dispatchEvent(new WheelEvent('wheel', { deltaY: direction * step, bubbles: true }));
      } catch { /* ignore */ }
    }
    hasAttachEditor() {
      if (!this.setupControl()) {
        // The editor lazy-renders sections; move it like a user would, then let
        // the next probe find Setup.
        this.scrollToEditorTop();
        this.nudgeEditor();
        if (!this.setupControl()) return false;
      }
      const text = `${document.body?.innerText || ''} ${this.root.innerText || ''}`.toLowerCase();
      return text.includes('creative') || text.includes('enter post id');
    }
    adoptRoot(el) {
      const root = el?.getRootNode?.();
      if (root && root.host && root !== this.root) this.root = root;
    }
    setupControl() {
      const selects = deepAll(this.root, 'select').filter(visible)
        .filter((select) => [...select.options].some((option) => /^use existing post$/i.test(option.textContent.trim())));
      if (selects.length) {
        this.adoptRoot(selects[0]);
        return selects[0];
      }
      const candidates = deepAll(this.root,
        'button, [role="button"], [role="combobox"], [aria-haspopup="listbox"], [tabindex]',
      ).filter(visible)
        .filter((el) => /^(create ad and message|use existing post)\s*[▾▼]?$/i.test(
          (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()));
      const preferred = candidates.filter((el) =>
        el.matches('[role="combobox"], [aria-haspopup="listbox"]'));
      if (preferred.length) {
        this.adoptRoot(preferred[0]);
        return preferred[0];
      }
      if (candidates.length) {
        this.adoptRoot(candidates[0]);
        return candidates[0];
      }
      const label = deepAll(this.root, 'div, span').find((el) =>
        el.children.length === 0 && visible(el) &&
        /^(create ad and message|use existing post)$/i.test((el.textContent || '').trim()));
      const control = label?.closest('[role="combobox"], [aria-haspopup], [tabindex], button, [role="button"]') ||
        label?.parentElement || null;
      if (control) this.adoptRoot(control);
      return control;
    }
    currentEditorRoot() {
      const setup = this.setupControl();
      if (!setup) fail('The Setup control was not found (“Create ad and message” / “Use existing post”). Open the copied ad’s editor and retry.');
      let el = setup;
      for (let i = 0; el && i < 14; i++, el = el.parentElement) {
        const text = el.textContent || '';
        if (/creative/i.test(text) && /setup/i.test(text)) {
          return el.closest('[role="dialog"], form, main, section') || el;
        }
      }
      return setup.closest('[role="dialog"], form, main, section') || document.body;
    }
    setupShowsExisting() {
      const setup = this.setupControl();
      if (!setup) return false;
      const text = setup.tagName === 'SELECT'
        ? setup.selectedOptions[0]?.textContent
        : (setup.innerText || setup.getAttribute('aria-label') || '');
      return /use existing post/i.test(text || '');
    }
    async chooseExistingPost() {
      const setup = this.setupControl();
      if (!setup) fail('The Setup control was not found.');
      if (setup.tagName === 'SELECT') {
        const option = [...setup.options].find((candidate) => /^use existing post$/i.test(candidate.textContent.trim()));
        if (!option) fail('“Use existing post” is not in the Setup menu.');
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(setup, option.value);
        setup.dispatchEvent(new Event('input', { bubbles: true }));
        setup.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        this.scrollIntoView(setup);
        guardedClick(setup, /create ad and message|use existing post/i, this.guard);
        const option = await waitFor(() => {
          const matches = [...this.root.querySelectorAll(
            '[role="option"], [role="radio"], [role="menuitem"], label, li, button, [role="button"], div, span',
          )].filter(visible)
            .filter((el) => (el.children.length === 0 ||
              el.matches('[role="option"], [role="radio"], [role="menuitem"], label, button, [role="button"]')) &&
              /^use existing post$/i.test((el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()));
          const preferred = matches.filter((el) =>
            el.matches('[role="option"], [role="radio"], [role="menuitem"]'));
          return (preferred.length ? preferred : matches)[0] || null;
        }, { guard: this.guard, label: 'the “Use existing post” option' });
        const clickable = option.closest('[role="option"], [role="radio"], [role="menuitem"], label, button, [role="button"]') ||
          option.parentElement || option;
        guardedClick(clickable, /use existing post/i, this.guard);
      }
      await waitFor(() => this.setupShowsExisting(), { guard: this.guard, label: '“Use existing post” selected' });
    }
    visibleFields() {
      return [...this.root.querySelectorAll('input, textarea, [contenteditable="true"]')].filter(visible);
    }
    isPrimaryField(el) {
      const primary = [...this.root.querySelectorAll('*')].find((node) =>
        node.children.length === 0 && visible(node) &&
        /^primary text$/i.test((node.textContent || '').trim()));
      if (!primary) return false;
      const marker = primary.getBoundingClientRect();
      const field = el.getBoundingClientRect();
      // Primary text is below the post-ID row; never treat it as the post box.
      return field.top > marker.top;
    }
    postInput() {
      const leaf = (re) => [...this.root.querySelectorAll('*')].filter((el) =>
        el.children.length === 0 && visible(el) && re.test((el.textContent || '').trim()));
      const inputs = [...this.root.querySelectorAll('input, textarea, [contenteditable="true"]')]
        .filter(visible);
      const markers = leaf(/^(enter post id|post id)$/i);
      const primary = leaf(/^primary text$/i)[0] || null;
      for (const marker of markers) {
        const label = marker.closest('label');
        if (label?.control) return label.control;
        if (marker.tagName === 'LABEL') {
          const inside = [...marker.querySelectorAll('input, textarea, [contenteditable="true"]')].filter(visible);
          if (inside.length === 1) return inside[0];
        }
        const after = inputs
          .filter((input) => marker.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING)
          // The post-ID box sits between “Enter post ID” and “Primary text”.
          // Anything after the primary-text heading is the ad copy, not this box.
          .filter((input) => !primary ||
            (input.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING))
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        if (after.length) return after[0];
      }
      return inputs.find((input) => {
        const label = input.labels?.[0]?.textContent || '';
        return /post id/i.test(`${input.getAttribute('aria-label') || ''} ` +
          `${input.getAttribute('placeholder') || ''} ${label}`.trim());
      }) || null;
    }
    async clickText(regex) {
      const scopes = [this.postPreview(), this.root].filter(Boolean);
      for (const scope of scopes) {
        const candidates = [...scope.querySelectorAll(
          'a, [role="link"], button, [role="button"], div, span',
        )].filter(visible)
          .filter((el) => regex.test((el.innerText || el.textContent || '')
            .replace(/\s+/g, ' ').trim()));
        if (!candidates.length) continue;
        const clickable = candidates.find((el) =>
          el.matches('a, [role="link"], button, [role="button"]')) ||
          candidates.find((el) => getComputedStyle(el).cursor === 'pointer') ||
          candidates[0].closest('a, [role="link"], button, [role="button"]') ||
          candidates[0];
        this.scrollIntoView(clickable);
        this.guard();
        clickable.click();
        return true;
      }
      return false;
    }
    postPreview() {
      const marker = [...this.root.querySelectorAll('*')].find((el) =>
        el.children.length === 0 && visible(el) && /^facebook post$/i.test((el.textContent || '').trim()));
      if (!marker) return null;
      let el = marker.parentElement;
      for (let i = 0; el && i < 6; i++, el = el.parentElement) {
        const text = el.innerText || '';
        if (/change post|create post|enter post id/i.test(text)) return el;
      }
      return marker.parentElement;
    }
    confirmButton(input) {
      const rect = input.getBoundingClientRect();
      const buttons = [...this.root.querySelectorAll('button, [role="button"]')].filter(visible)
        .map((el) => ({ el, rect: el.getBoundingClientRect(),
          label: `${el.getAttribute('aria-label') || ''} ${el.innerText || ''}`.replace(/\s+/g, ' ').trim() }))
        .filter(({ label }) => !/cancel|clear|remove|delete|change post|create post/i.test(label));
      const named = buttons.find(({ label }) =>
        /confirm|apply|save|check|✓|submit|done/i.test(label));
      if (named) return named.el;
      // The checkmark usually has no text; take the first button to the right
      // of the post-ID input in the same row.
      const row = buttons
        .filter(({ rect: r }) => r.top < rect.bottom + 30 && r.bottom > rect.top - 30 && r.left >= rect.right - 10)
        .sort((a, b) => a.rect.left - b.rect.left);
      if (row.length) return row[0].el;
      const after = buttons.filter(({ el }) =>
        input.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      return after[0]?.el || null;
    }
    detectEditor() {
      const setups = findAll(this.root, 'combobox', /^Ad setup$/i);
      if (setups.length !== 1) return null;
      const setup = setups[0];
      // Climb while this subtree contains exactly one draft indicator; the last
      // such ancestor is the editor rather than the table behind it.
      let best = null;
      for (let el = setup; el && el !== this.root; el = el.parentElement) {
        const drafts = findAll(el, 'status', PROFILE.draft).length;
        if (drafts > 1) break;
        if (drafts === 1) {
          best = el;
          if (el.matches('[role="dialog"], [role="region"], aside, main, section, form')) break;
          continue;
        }
        if (best) break;
      }
      if (best) return best;
      const scope = [...this.root.querySelectorAll('[role="dialog"], [role="region"], aside, main, section, form')]
        .filter((el) => visible(el) && el.contains(setup) &&
          findAll(el, 'combobox', /^Ad setup$/i).length === 1);
      return scope[0] || setup.closest('[role="dialog"], [role="region"], aside, main, section, form') || setup.parentElement;
    }
    editorDiagnostics() {
      const text = (document.body?.innerText || '').replace(/\s+/g, ' ').toLowerCase();
      const has = (value) => text.includes(value);
      return `Setup control: ${this.setupControl() ? 1 : 0}, ` +
        `Ad setup: ${findAll(this.root, 'combobox', /^Ad setup$/i).length}, ` +
        `Identity: ${findAll(this.root, 'region', /^Identity$/i).length}, ` +
        `draft status: ${findAll(this.root, 'status', PROFILE.draft).length}, ` +
        `save status: ${findAll(this.root, 'status', PROFILE.saved).length}; ` +
        `text Setup: ${has('setup')}, Create ad and message: ${has('create ad and message')}, ` +
        `Use existing post: ${has('use existing post')}, Enter post ID: ${has('enter post id')}, ` +
        `Creative: ${has('creative')}, In draft: ${has('in draft')}, saved: ${has('saved')}; ` +
        `iframes: ${document.querySelectorAll('iframe').length}; path: ${location.pathname}`;
    }
    async editor() {
      if (this.currentMode) return this.currentEditorRoot();
      let root;
      try {
        root = await waitFor(() => {
          const regions = findAll(this.root, 'region', PROFILE.editor);
          if (regions.length > 1) fail('More than one ad editor is visible.');
          return regions[0] || this.detectEditor();
        }, { guard: this.guard, timeout: 15000, label: 'the ad editor' });
      } catch (error) {
        if (error.draftSafe && /Timed out/.test(error.message)) {
          fail(`The ad editor was not found (${this.editorDiagnostics()}). Open a copied ad’s editor and retry.`);
        }
        throw error;
      }
      await waitFor(() => hasDraftStatus(root), { guard: this.guard, label: 'an unpublished ad editor' });
      return root;
    }
    async openAd(_source, _draft, row) {
      await this.navigateChild(row.draftAdId);
      const evidence = postEvidence(await this.editor());
      if (evidence?.pageId !== row.pageId || evidence.storyId !== row.storyId) {
        fail('The draft Page or original post changed before editing.');
      }
      this.expectedRow = row;
      this.guard();
    }
    async attachPost(row) {
      if (this.currentMode) {
        await this.currentEditorRoot();
        if (await this.verifyPost(row)) return;
        await this.chooseExistingPost();
        this.scrollToCreative();
        const beforeFields = new Set(this.visibleFields());
        if (!this.postInput()) {
          const opened = await this.clickText(/^enter post id$/i);
          if (opened) await new Promise((resolve) => setTimeout(resolve, 700));
        }
        let input = this.postInput();
        if (!input) {
          try {
            input = await waitFor(() => this.visibleFields()
              .find((field) => !beforeFields.has(field) && !this.isPrimaryField(field)),
            { guard: this.guard, timeout: 8000, label: 'the new post ID field' });
          } catch (error) {
            if (error.draftSafe && /Timed out/.test(error.message)) {
              fail('The post ID field did not open. Click “Enter post ID” under Creative, then retry.');
            }
            throw error;
          }
        }
        this.scrollIntoView(input);
        setValue(input, row.postId, this.guard);
        await new Promise((resolve) => setTimeout(resolve, 300));
        const confirm = this.confirmButton(input);
        if (confirm) {
          this.scrollIntoView(confirm);
          const label = `${confirm.getAttribute('aria-label') || ''} ${confirm.innerText || ''}`.trim();
          if (PROFILE.forbidden.test(label)) fail('Refused a publishing control.');
          this.guard();
          confirm.click();
        } else {
          input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
        }
        await waitFor(() => this.verifyPost(row),
          { guard: this.guard, timeout: 15000, label: 'the attached post preview' });
        return;
      }
      const editor = await this.editor();
      if (await this.verifyPost(row)) return;
      if (!this.pageMatches(editor, row)) fail('The draft Page identity changed. No edits were made.');
      this.changed.add(row.draftAdId);
      this.saveObserver?.disconnect();
      this.saveObserver = new MutationObserver(() => {
        if (findAll(editor, 'status', /^Saving(?:…|\.\.\.)?$/i).length) this.savingObserved.add(row.draftAdId);
      });
      this.saveObserver.observe(editor, { subtree: true, childList: true, characterData: true });
      const setup = await this.control(editor, 'combobox', /^Ad setup$/i);
      if (setup.tagName === 'SELECT') {
        const options = [...setup.options].filter((option) => /^Use existing post$/i.test(option.textContent.trim()));
        if (options.length !== 1) fail('Use existing post is unavailable.');
        this.guard();
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(setup, options[0].value);
        setup.dispatchEvent(new Event('input', { bubbles: true }));
        setup.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        guardedClick(setup, /^Ad setup$/i, this.guard);
        await this.click(this.root, 'option', /^Use existing post$/i);
      }
      await waitFor(() => this.existingPostSelected(editor), { guard: this.guard, label: 'Use existing post selected' });
      await this.click(editor, 'button', /^Enter post ID$/i);
      const dialog = await this.control(this.root, 'dialog', /^Enter post ID$/i);
      setInput(await this.control(dialog, 'textbox', /^Post ID$/i), row.postId, this.guard);
      await this.click(dialog, 'button', /^Submit$/i);
      await waitFor(() => !visible(dialog), { guard: this.guard, label: 'post confirmation' });
      await waitFor(() => this.postMatches(editor, row), { guard: this.guard, label: 'the attached original post and Page' });
    }
    existingPostSelected(editor) {
      const setup = unique(editor, 'combobox', /^Ad setup$/i);
      if (!setup) return false;
      const value = setup.tagName === 'SELECT' ? setup.selectedOptions[0]?.textContent :
        setup.getAttribute('aria-valuetext') || setup.textContent;
      return /^Use existing post$/i.test((value || '').trim());
    }
    pageMatches(editor, row) {
      // Page identity must also be independently exposed in the Identity area.
      const identity = unique(editor, 'region', /^Identity$/i);
      const pageLinks = identity ? [...identity.querySelectorAll('a[href]')].filter(visible) : [];
      const pageMatches = pageLinks.some((link) => {
        const url = new URL(link.href);
        return /(^|\.)facebook\.com$/.test(url.hostname) &&
          (url.pathname === `/${row.pageId}` || url.pathname === `/${row.pageId}/` ||
           (url.pathname === '/profile.php' && url.searchParams.get('id') === row.pageId));
      });
      return pageMatches;
    }
    postMatches(editor, row) {
      const evidence = postEvidence(editor);
      return this.pageMatches(editor, row) && evidence?.storyId === row.storyId && evidence.pageId === row.pageId;
    }
    async verifyPost(row) {
      this.guard();
      if (this.currentMode) {
        const root = this.currentEditorRoot();
        if (!this.setupShowsExisting()) return false;
        const preview = this.postPreview();
        const scope = preview || root;
        const text = `${scope.innerText || ''} ${scope.textContent || ''}`.replace(/\s+/g, ' ');
        const digits = text.replace(/\D/g, '');
        const links = [...scope.querySelectorAll('a[href]')].map((link) => link.href).join(' ');
        const postOk = text.includes(row.postId) || links.includes(row.postId) ||
          digits.includes(row.postId.slice(0, 10));
        return postOk && !/invalid|error|couldn't|could not|try again|failed/i.test(text);
      }
      const editor = await this.editor();
      return this.existingPostSelected(editor) && this.postMatches(editor, row);
    }
    async waitAttached(row) {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        this.guard();
        if (await this.verifyPost(row)) return true;
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      fail('Post attachment was not verified. The post preview did not update.');
    }
    async waitSaved(row) {
      if (this.currentMode) {
        const root = this.currentEditorRoot();
        await waitFor(() => this.verifyPost(row) &&
          !/saving|error|failed|invalid/i.test(root.innerText || ''),
        { guard: this.guard, timeout: 30000, label: `the attached post on ad ${row.draftAdId}` });
        // No save badge was found in this layout; require a short quiet period
        // after the post preview and the absence of errors.
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (!/all (edits|changes) saved|\bsaved\b/i.test(root.innerText || '')) {
          row.note = [row.note, 'No save badge was visible; confirm the draft save in Ads Manager.']
            .filter(Boolean).join(' ');
        }
        return this.verifyPost(row);
      }
      const editor = await this.editor();
      await waitFor(() => {
        const savedText = [...editor.querySelectorAll('span, div, p')].some((el) =>
          el.children.length === 0 && visible(el) &&
          /^all (edits|changes) saved$/i.test((el.textContent || '').trim()));
        const saved = findAll(editor, 'status', PROFILE.saved).length > 0 || savedText;
        const saving = findAll(editor, 'status', /saving|unsaved|error|failed/i).length;
        return saved && !saving && hasDraftStatus(editor) &&
          (!this.changed.has(row.draftAdId) || this.savingObserved.has(row.draftAdId)) &&
          this.existingPostSelected(editor) && this.postMatches(editor, row);
      }, { guard: this.guard, timeout: 30000, label: `saved unpublished draft ad ${row.draftAdId}` });
      return true;
    }
    dispose() {
      this.saveObserver?.disconnect();
    }
    partial() {
      return this.draft ? { adsetId: this.draft.adsetId, ads: this.draft.ads } : null;
    }
    async verifyStructure(source, draft, rows) {
      this.guard();
      const records = this.records();
      const parent = records.filter((row) => !row.id && row.adsetId === draft.adsetId &&
        row.campaignId === source.campaignId && row.unpublished);
      const children = records.filter((row) => row.id && row.adsetId === draft.adsetId && row.unpublished);
      if (parent.length !== 1 || children.length !== rows.length ||
        !rows.every((row) => children.some((child) => child.id === row.draftAdId))) {
        fail('The saved draft structure could not be verified.');
      }
      // Reopen every ad: a stale "saved" badge during editing is insufficient.
      for (const row of rows) {
        await this.openAd(source, draft, row);
        if (!await this.verifyPost(row)) fail('Post attachment did not survive reopening the draft.');
        await this.waitSaved(row);
      }
    }
  }
  globalThis.AMHDraftUI = { AdsManagerUI, PROFILE, waitFor, guardedClick, setInput, unique, postEvidence };
})();
