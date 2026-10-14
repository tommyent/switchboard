import {defaults, loadState} from './core.js';
import {$, message, installBrand} from './ui.js';
const form = $('#options-form');
let dirty = false;
function updateApps() { form.elements.appsFirst.disabled = !form.elements.groupApps.checked; }
form.addEventListener('change', () => { dirty = true; message('Unsaved changes'); updateApps(); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  $('#save').disabled = true;
  $('#options-fields').disabled = true;
  const options = Object.fromEntries(Object.keys(defaults).map(key => [key, form.elements[key].checked]));
  try { await chrome.storage.sync.set(options); dirty = false; message('Preferences saved.'); }
  catch (error) { message(`Could not save preferences. ${error.message}`, true); }
  finally { $('#save').disabled = false; $('#options-fields').disabled = false; updateApps(); }
});
window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
installBrand();
try {
  const state = await loadState();
  for (const [key, value] of Object.entries(state.options)) form.elements[key].checked = value;
  $('#options-fields').disabled = false; $('#save').disabled = false; updateApps();
  $('#storage-status').textContent = state.localProfiles ? 'Profiles saved on this device' : 'Ready for Chrome Sync';
  $('#storage-description').textContent = state.localProfiles
    ? 'Your latest profiles are stored locally because a sync save failed. Saving profiles again will retry.'
    : 'Preferences and profiles use Chrome sync storage. Syncing between devices depends on your Chrome settings.';
} catch (error) { message(`Could not load preferences. ${error.message}`, true); }
