import {loadState, saveProfiles, profileLabel, reserved, isReserved, validateName, visibleItems} from './core.js';
import {$, node, button, icon, message, preserveFocus, installBrand} from './ui.js';
let state, selected, dirty = false, renaming = false, saving = false;
function changed() { dirty = true; $('#save-state').textContent = 'Unsaved changes'; }
function renderNavigation() {
  const list = $('#profile-list'); list.replaceChildren();
  const names = [...Object.keys(reserved), ...Object.keys(state.profiles).filter(name => !name.startsWith('__')).sort((a, b) => a.localeCompare(b))];
  for (const name of names) {
    const control = button('', 'profile-nav-item', () => { selected = name; $('#membership-search').value = ''; render(); });
    control.append(node('span', '', `${name === '__favorites' ? '☆' : name === '__always_on' ? '◉' : '▦'}  ${profileLabel(name)}`), node('span', 'pill', String((state.profiles[name] || []).length)));
    control.setAttribute('aria-current', name === selected ? 'true' : 'false');
    control.dataset.focus = `nav-${name}`; control.disabled = saving;
    list.append(control);
  }
}
function render() {
  renderNavigation();
  $('#editor-empty').hidden = true; $('#editor').hidden = false;
  $('#profile-name').textContent = profileLabel(selected);
  $('#profile-type').textContent = isReserved(selected) ? 'SPECIAL LIST' : 'PROFILE';
  $('#rename').hidden = $('#delete').hidden = isReserved(selected);
  $('#profile-description').textContent = selected === '__favorites'
    ? 'Your go-to extensions, pinned to the top of the popup. This list does not change what’s enabled.'
    : selected === '__always_on'
      ? 'Included whenever you apply a profile. To also protect these when pausing, turn on “Protect Always On” in Settings.'
      : 'Applying this profile enables the selected extensions plus Always On, and disables other editable extensions. Apps and managed extensions stay as they are.';
  renderMembership();
}
function renderMembership() {
  const ids = state.profiles[selected] || [];
  const extensions = state.items.filter(item => item.type === 'extension' && item.mayDisable !== false);
  const list = $('#membership'); list.replaceChildren();
  $('#membership-count').textContent = `${ids.length} selected`;
  const shown = visibleItems(extensions, $('#membership-search').value);
  for (const item of shown) {
    const label = node('label', 'membership-row');
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = ids.includes(item.id);
    input.dataset.focus = `member-${item.id}`; input.disabled = saving;
    input.addEventListener('change', () => {
      const next = new Set(state.profiles[selected] || []);
      if (input.checked) next.add(item.id); else next.delete(item.id);
      state.profiles[selected] = [...next]; changed();
      $('#membership-count').textContent = `${next.size} selected`; renderNavigation();
    });
    const text = node('span', 'extension-detail'); text.append(node('span', 'extension-name', item.name), node('span', 'extension-meta', item.installType === 'development' ? 'Developer extension' : item.enabled ? 'Currently enabled' : 'Currently disabled'));
    label.append(icon(item), text, input); list.append(label);
  }
  if (!shown.length) list.append(node('p', 'empty', extensions.length ? 'No matching extensions.' : 'No editable extensions installed yet.'));
  const unavailable = ids.filter(id => !extensions.some(item => item.id === id));
  if (unavailable.length) list.append(node('p', 'membership-note', `${unavailable.length} saved selection(s) are unavailable on this device. They will be kept unless you choose None.`));
}
$('#membership-search').addEventListener('input', renderMembership);
$('#select-all').addEventListener('click', () => {
  state.profiles[selected] = [...new Set([...(state.profiles[selected] || []), ...state.items.filter(item => item.type === 'extension' && item.mayDisable !== false).map(item => item.id)])]; changed(); render();
});
$('#select-none').addEventListener('click', () => { state.profiles[selected] = []; changed(); render(); });
function nameDialog(rename) {
  renaming = rename; $('#dialog-title').textContent = rename ? 'Rename profile' : 'New profile';
  $('#new-name').value = rename ? selected : ''; $('#name-error').textContent = '';
  $('#name-dialog').showModal(); $('#new-name').focus();
}
$('#new-profile').addEventListener('click', () => nameDialog(false));
$('#rename').addEventListener('click', () => nameDialog(true));
$('#cancel-name').addEventListener('click', () => $('#name-dialog').close());
$('#name-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const name = validateName($('#new-name').value, state.profiles, renaming ? selected : undefined);
    const ids = renaming ? [...(state.profiles[selected] || [])] : state.items.filter(item => item.type === 'extension' && item.enabled && item.mayDisable !== false).map(item => item.id);
    if (renaming) delete state.profiles[selected];
    Object.defineProperty(state.profiles, name, {value: ids, writable: true, enumerable: true, configurable: true});
    selected = name; changed(); render(); $('#name-dialog').close();
  } catch (error) { $('#name-error').textContent = error.message; }
});
$('#delete').addEventListener('click', () => $('#delete-dialog').showModal());
$('#delete-dialog').addEventListener('close', () => {
  if ($('#delete-dialog').returnValue !== 'delete') return;
  delete state.profiles[selected]; selected = '__favorites'; changed(); render();
});
$('#save-profiles').addEventListener('click', async () => {
  if (saving) return;
  saving = true;
  for (const el of document.querySelectorAll('main button, main input')) el.disabled = true;
  try {
    const local = await saveProfiles(state.profiles);
    dirty = false; $('#save-state').textContent = 'All changes saved';
    $('#profile-storage').textContent = local ? 'Profiles stored on this device. Save again to retry sync.' : 'Profiles saved to Chrome sync storage.';
    message(local ? 'Saved on this device. Chrome Sync was unavailable; your profiles are safe here.' : 'Profiles saved.');
  } catch (error) { message(`Could not save profiles. ${error.message}`, true); }
  finally {
    saving = false;
    for (const el of document.querySelectorAll('main button, main input')) el.disabled = false;
    preserveFocus(render);
  }
});
window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
installBrand();
try { state = await loadState(); selected = '__favorites'; $('#new-profile').disabled = false; render(); }
catch (error) { message(`Could not load profiles. ${error.message}`, true); }
