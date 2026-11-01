export const defaults = Object.freeze({
  showHeader: true, groupApps: true, appsFirst: false, enabledFirst: false,
  searchBox: true, showOptions: true, keepAlwaysOn: false, showReserved: false
});
export const reserved = Object.freeze({__always_on: 'Always On', __favorites: 'Favorites'});
export const isReserved = name => Object.hasOwn(reserved, name);
export const profileLabel = name => isReserved(name) ? reserved[name] : name;
export const isApp = item => ['hosted_app', 'packaged_app', 'legacy_packaged_app'].includes(item.type);
export const manageable = (items, selfId) => items.filter(item => item.id !== selfId && (item.type === 'extension' || isApp(item)));
export const canChange = (item, enabled) => enabled ? item.mayEnable !== false : item.mayDisable !== false;

export function cleanProfiles(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([name, ids]) => name.trim() && Array.isArray(ids))
    .map(([name, ids]) => [name, [...new Set(ids.filter(id => typeof id === 'string'))]]));
}

export function validateName(name, profiles, current) {
  name = name.trim();
  if (!name || name.length > 60) throw new Error('Choose a name between 1 and 60 characters.');
  if (name.startsWith('__')) throw new Error('Names starting with __ are reserved.');
  if (name !== current && Object.hasOwn(profiles, name)) throw new Error('That profile name is already in use.');
  return name;
}

export async function loadState(api = chrome) {
  const [sync, local, items] = await Promise.all([
    api.storage.sync.get(null), api.storage.local.get(null), api.management.getAll()
  ]);
  const options = Object.fromEntries(Object.entries(defaults).map(([key, value]) =>
    [key, typeof sync[key] === 'boolean' ? sync[key] : value]));
  return {options, profiles: cleanProfiles(local.localProfiles ? local.profiles : sync.profiles),
    localProfiles: !!local.localProfiles, items: manageable(items, api.runtime.id),
    paused: Array.isArray(local.paused) ? local.paused.filter(id => typeof id === 'string') : []};
}

export async function saveProfiles(profiles, api = chrome) {
  profiles = cleanProfiles(profiles);
  // Write the fallback first so a sync failure never strands the latest edit.
  await api.storage.local.set({profiles, localProfiles: true});
  try { await api.storage.sync.set({profiles}); }
  catch { return true; }
  await api.storage.local.set({localProfiles: false});
  return false;
}

export function visibleItems(items, query = '', filter = 'all', enabledFirst = false) {
  const q = query.trim().toLocaleLowerCase();
  return items.filter(item => item.name.toLocaleLowerCase().includes(q))
    .filter(item => q || filter === 'all' || (filter === 'enabled' ? item.enabled : !item.enabled))
    .sort((a, b) => (enabledFirst ? Number(b.enabled) - Number(a.enabled) : 0) || a.name.localeCompare(b.name));
}

export function profileChanges(items, ids, alwaysOn = []) {
  const wanted = new Set([...ids, ...alwaysOn]);
  return items.filter(item => item.type === 'extension' && item.mayDisable !== false && item.enabled !== wanted.has(item.id))
    .map(item => ({item, enabled: wanted.has(item.id)}));
}

export function matchesProfile(items, ids, alwaysOn = []) {
  return profileChanges(items, ids, alwaysOn).length === 0;
}

export async function applyChanges(changes, api = chrome) {
  return Promise.all(changes.map(async ({item, enabled}) => {
    try {
      if (!canChange(item, enabled)) throw new Error('Chrome does not allow this change.');
      await api.management.setEnabled(item.id, enabled);
      return {id: item.id, ok: true};
    } catch (error) { return {id: item.id, ok: false, error: `${item.name}: ${error.message}`}; }
  }));
}

export async function pauseOrRestore(state, api = chrome) {
  const restoring = state.paused.length > 0;
  const protectedIds = state.options.keepAlwaysOn ? state.profiles.__always_on || [] : [];
  const changes = restoring
    ? state.items.filter(item => state.paused.includes(item.id) && !item.enabled)
      .map(item => ({item, enabled: true}))
    : state.items.filter(item => item.type === 'extension' && item.enabled && item.mayDisable !== false && !protectedIds.includes(item.id))
      .map(item => ({item, enabled: false}));
  if (!restoring) await api.storage.local.set({paused: changes.map(({item}) => item.id)});
  const results = await applyChanges(changes, api);
  // Keep failures recoverable when restoring; do not restore failed pauses.
  const paused = results.filter(result => restoring ? !result.ok : result.ok).map(result => result.id);
  await api.storage.local.set({paused});
  return results;
}
