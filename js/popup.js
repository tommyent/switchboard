import {loadState, visibleItems, isApp, canChange, profileLabel, profileChanges, matchesProfile, applyChanges, pauseOrRestore} from './core.js';
import {$, node, button, icon, message, resultMessage, preserveFocus, installBrand} from './ui.js';

let state, filter = 'all', filterBeforeSearch, busy = false;
function render() {
  for (const control of document.querySelectorAll('[data-filter]')) control.setAttribute('aria-pressed', String(control.dataset.filter === filter));
  $('#brand').hidden = !state.options.showHeader;
  $('#search-wrap').hidden = !state.options.searchBox;
  const extensions = state.items.filter(item => !isApp(item));
  $('#count').textContent = `${extensions.filter(item => item.enabled).length} of ${extensions.length} on`;
  $('#pause').textContent = state.paused.length ? '↺ Restore extensions' : 'Ⅱ Pause extensions';
  $('#pause').disabled = busy || (!state.paused.length && !extensions.some(item => item.enabled && item.mayDisable !== false && !(state.options.keepAlwaysOn && state.profiles.__always_on?.includes(item.id))));
  const chips = $('#profile-chips');
  chips.replaceChildren();
  for (const [name, ids] of Object.entries(state.profiles)) {
    if (name.startsWith('__') && (!state.options.showReserved || !ids.length)) continue;
    const chip = button(profileLabel(name), 'profile-chip', () => run(() => applyChanges(profileChanges(state.items, ids, state.profiles.__always_on)), `Applied ${profileLabel(name)}.`));
    chip.dataset.focus = `profile-${name}`;
    chip.setAttribute('aria-pressed', String(matchesProfile(state.items, ids, state.profiles.__always_on)));
    chip.disabled = busy;
    chips.append(chip);
  }
  if (!chips.children.length) {
    const link = node('a', 'profile-chip new-profile', '+ Create a profile');
    link.href = 'profiles.html'; link.target = '_blank'; chips.append(link);
  }
  const list = $('#extension-list');
  list.replaceChildren();
  const items = visibleItems(state.items, state.options.searchBox ? $('#search').value : '', filter, state.options.enabledFirst);
  const favorites = items.filter(item => !isApp(item) && state.profiles.__favorites?.includes(item.id));
  if (favorites.length) addGroup('Favorites', favorites, '★');
  const rest = items.filter(item => !favorites.includes(item));
  if (state.options.groupApps) {
    const groups = [['Extensions', rest.filter(item => !isApp(item))], ['Apps', rest.filter(isApp)]];
    if (state.options.appsFirst) groups.reverse();
    for (const [name, entries] of groups) if (entries.length) addGroup(name, entries);
  } else if (rest.length) addGroup('All items', rest);
  if (!items.length) list.append(node('p', 'empty', state.items.length ? 'No matches. Try another search or filter.' : 'Your extensions will appear here.'));

  function addGroup(name, entries, prefix = '') {
    const section = node('section', 'extension-group');
    section.setAttribute('aria-label', name);
    section.append(node('h2', 'group-heading', `${prefix ? prefix + ' ' : ''}${name} · ${entries.length}`));
    for (const item of entries) {
      const row = node('div', `extension-row ${item.enabled ? 'is-on' : 'is-off'}`);
      row.append(icon(item));
      const detail = node('div', 'extension-detail');
      detail.append(node('span', 'extension-name', item.name));
      const labels = [isApp(item) ? 'App' : item.enabled ? 'Enabled' : 'Disabled'];
      if (state.profiles.__always_on?.includes(item.id)) labels.push('Always On');
      if (item.installType === 'development') labels.push('Developer');
      if (!canChange(item, !item.enabled)) labels.push('Managed by Chrome');
      detail.append(node('span', 'extension-meta', labels.join(' · ')));
      row.append(detail);
      if (state.options.showOptions && item.optionsUrl) {
        const settings = button('⚙', 'icon-button', () => {
          chrome.tabs.create({url: item.optionsUrl}).catch(error => message(error.message, true));
        });
        settings.setAttribute('aria-label', `Settings for ${item.name}`);
        settings.title = `Settings for ${item.name}`;
        settings.dataset.focus = `settings-${item.id}`;
        row.append(settings);
      }
      if (isApp(item)) {
        const launch = button('Open ↗', 'small-button', () => {
          chrome.management.launchApp(item.id).catch(error => message(error.message, true));
        });
        launch.setAttribute('aria-label', `Launch ${item.name}`);
        launch.disabled = busy;
        launch.dataset.focus = `launch-${item.id}`;
        row.append(launch);
      } else {
        const input = document.createElement('input');
        input.type = 'checkbox'; input.className = 'switch'; input.setAttribute('role', 'switch');
        input.checked = item.enabled;
        input.disabled = busy || !canChange(item, !item.enabled);
        input.setAttribute('aria-label', `Enable ${item.name}`);
        input.dataset.focus = `toggle-${item.id}`;
        input.addEventListener('change', () => run(() => applyChanges([{item, enabled: input.checked}]), `${item.name} ${input.checked ? 'enabled' : 'disabled'}.`));
        row.append(input);
      }
      section.append(row);
    }
    list.append(section);
  }
}

async function run(action, success) {
  if (busy) return;
  busy = true;
  message('');
  const focus = document.activeElement?.dataset.focus;
  try {
    // Start the API operation directly from the user gesture.
    const pending = action();
    render();
    resultMessage(await pending, success);
  } catch (error) { message(error.message, true); }
  finally {
    busy = false;
    await refresh();
    if (focus) [...document.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === focus)?.focus();
  }
}
async function refresh() {
  try { state = await loadState(); preserveFocus(render); }
  catch (error) { message(`Could not load your extensions. ${error.message}`, true); }
}
$('#search').addEventListener('input', () => {
  if (!state?.options.searchBox) return;
  if ($('#search').value.trim()) {
    if (filterBeforeSearch === undefined) {
      filterBeforeSearch = filter;
      filter = 'all';
    }
  } else if (filterBeforeSearch !== undefined) {
    filter = filterBeforeSearch;
    filterBeforeSearch = undefined;
  }
  render();
});
for (const control of document.querySelectorAll('[data-filter]')) control.addEventListener('click', () => {
  filter = control.dataset.filter;
  if (state) render();
});
$('#pause').addEventListener('click', () => run(() => pauseOrRestore(state), state.paused.length ? 'Extensions restored.' : 'Extensions paused. Restore them whenever you’re ready.'));
document.addEventListener('keydown', event => {
  if (event.key === '/' && state?.options.searchBox && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault(); $('#search').focus();
  }
});
installBrand();
if (globalThis.chrome?.management) {
  for (const name of ['onEnabled', 'onDisabled', 'onInstalled', 'onUninstalled']) chrome.management[name].addListener(() => { if (!busy) refresh(); });
  chrome.storage.onChanged.addListener(() => { if (!busy) refresh(); });
  await refresh();
} else message('Open Switchboard as a Chrome extension to see your installed extensions.', true);
