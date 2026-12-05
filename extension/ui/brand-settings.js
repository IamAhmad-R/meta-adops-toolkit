import { allMappings, editMapping, clearMappings, relationships } from '../src/brand/store.js';
import { domain, term } from '../src/brand/platforms.js';
import { pageId } from '../src/brand/identity.js';
import { element } from './research-panel.js';

const root = document.getElementById('brandMappingForm');
const status = element('p', '', { role: 'status' });
const picker = element('select', null, { 'aria-label': 'Saved domain' });
const editor = element('div', null, { class: 'mapping-editor', hidden: true });
const newDomain = element('div', null, { class: 'mapping-add' });
const field = (label, value = '', attrs = {}) => {
  const line = element('label', label, { class: 'field' });
  const input = element('input', null, { type: 'text', ...attrs });
  input.value = value;
  line.append(input);
  return [line, input];
};
const action = (text, handler, attrs = {}) => {
  const button = element('button', text, { type: 'button', ...attrs });
  button.onclick = async () => {
    button.disabled = true;
    try { await handler(); }
    catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  };
  return button;
};
const [hostLabel, hostInput] = field('New domain');
newDomain.append(hostLabel, action('Add domain', async () => {
  const host = domain(hostInput.value);
  if (!host) throw new Error('Enter a valid website domain.');
  await editMapping(host, (current) => current);
  hostInput.value = '';
  await load(host);
}));
root.append(picker, newDomain, status, editor, action('Clear all mappings', async () => {
  if (!window.confirm('Clear all saved advertiser mappings and rejections?')) return;
  await clearMappings();
  await load();
}, { class: 'destructive-control' }));
picker.onchange = () => load(picker.value).catch((error) => { status.textContent = error.message; });

async function load(selected) {
  const mappings = await allMappings();
  picker.replaceChildren(element('option', 'Choose a saved domain', { value: '' }),
    ...Object.keys(mappings).sort().map((host) => element('option', host, { value: host })));
  picker.value = selected || '';
  editor.replaceChildren();
  editor.hidden = !selected || !mappings[selected];
  if (editor.hidden) return;
  const mapping = mappings[selected];
  const [brandLabel, brand] = field('Saved brand name', mapping.brandName, { maxlength: 100 });
  const [namesLabel, names] = field('Alternative names, comma separated', mapping.names.join(', '), { maxlength: 1200 });
  const [domainsLabel, domains] = field('Confirmed alternative domains, comma separated', mapping.domains.join(', '), { maxlength: 1200 });
  const [idLabel, id] = field('Facebook Page ID', '', { inputmode: 'numeric', maxlength: 30 });
  const [nameLabel, name] = field('Advertiser name', '', { maxlength: 100 });
  const [aliasLabel, alias] = field('Facebook alias', '', { maxlength: 100 });
  const relationshipLabel = element('label', 'Relationship', { class: 'field' });
  const relationship = element('select', null);
  for (const [value, label] of Object.entries(relationships)) relationship.append(element('option', label, { value }));
  relationshipLabel.append(relationship);
  editor.append(brandLabel, namesLabel, domainsLabel, action('Save website identity', async () => {
    const alternatives = domains.value.split(',').map((item) => item.trim()).filter(Boolean);
    if (alternatives.some((item) => !domain(item))) throw new Error('Enter valid alternative domains.');
    await editMapping(selected, (current) => ({ ...current, brandName: brand.value,
      names: names.value.split(','), domains: alternatives }));
    status.textContent = 'Website identity saved.';
    await load(selected);
  }), element('h3', 'Confirmed advertisers'), idLabel, nameLabel, aliasLabel, relationshipLabel, action('Add or update advertiser', async () => {
    const value = pageId(id.value.trim());
    if (!value || !term(name.value)) throw new Error('Enter a numeric Page ID and advertiser name.');
    await editMapping(selected, (current) => ({ ...current,
      advertisers: [{ id: value, name: name.value, alias: alias.value.trim(), relationship: relationship.value },
        ...current.advertisers.filter((item) => item.id !== value)],
      rejected: current.rejected.filter((item) => item !== value),
    }));
    status.textContent = 'Advertiser saved.';
    await load(selected);
  }));
  for (const advertiser of mapping.advertisers) {
    const row = element('p', advertiser.name + ' · ' + advertiser.id + ' ');
    row.append(action('Edit', () => {
      id.value = advertiser.id;
      name.value = advertiser.name;
      alias.value = advertiser.alias;
      relationship.value = advertiser.relationship;
      id.focus();
    }),
      action('Remove', async () => {
        await editMapping(selected, (current) => ({ ...current, advertisers: current.advertisers.filter(({ id }) => id !== advertiser.id) }));
        await load(selected);
      }));
    editor.append(row);
  }
  editor.append(element('h3', 'Rejected advertisers'));
  for (const rejected of mapping.rejected) {
    const row = element('p', rejected + ' ');
    row.append(action('Allow again', async () => {
      await editMapping(selected, (current) => ({ ...current, rejected: current.rejected.filter((item) => item !== rejected) }));
      await load(selected);
    }));
    editor.append(row);
  }
  editor.append(action('Remove domain', async () => {
    if (!window.confirm('Remove the saved mappings for ' + selected + '?')) return;
    await editMapping(selected, () => null);
    await load();
  }));
}

await load();
