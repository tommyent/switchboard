import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults, cleanProfiles, manageable, visibleItems, validateName, profileLabel, isReserved, loadState, saveProfiles, profileChanges, matchesProfile, applyChanges, pauseOrRestore} from '../js/core.js';

function fixture({sync = {}, local = {}, failSync = false, failLocal = false, failId} = {}) {
  const items = [
    {id: 'a', name: 'Alpha', type: 'extension', enabled: true, mayDisable: true},
    {id: 'b', name: 'Beta', type: 'extension', enabled: false, mayDisable: true},
    {id: 'c', name: 'Protected', type: 'extension', enabled: true, mayDisable: false},
    {id: 'app', name: 'App', type: 'hosted_app', enabled: true},
    {id: 'self', name: 'Switchboard', type: 'extension', enabled: true},
    {id: 'theme', name: 'Theme', type: 'theme', enabled: true}
  ];
  const calls = [];
  const area = (data, failure) => ({get: async () => structuredClone(data), set: async values => {
    if (failure) throw new Error('Storage unavailable'); Object.assign(data, structuredClone(values));
  }});
  return {items, sync, local, calls, api: {
    runtime: {id: 'self'}, storage: {sync: area(sync, failSync), local: area(local, failLocal)},
    management: {getAll: async () => structuredClone(items), setEnabled: async (id, enabled) => {
      calls.push([id, enabled]); if (id === failId) throw new Error('Permission denied');
      items.find(item => item.id === id).enabled = enabled;
    }}
  }};
}
test('load preserves false preferences and excludes self/themes by identity', async () => {
  const {api} = fixture({sync: {searchBox: false, groupApps: 'bad', profiles: {Work: ['a', 'a']}}});
  const state = await loadState(api);
  assert.equal(state.options.searchBox, false); assert.equal(state.options.groupApps, true);
  assert.deepEqual(state.profiles, {Work: ['a']});
  assert.deepEqual(state.items.map(item => item.id), ['a', 'b', 'c', 'app']);
  assert.equal(manageable([{id: 'other', name: 'Switchboard', type: 'extension'}], 'self').length, 1);
});
test('local fallback wins over stale sync data', async () => {
  const {api} = fixture({sync: {profiles: {Stale: ['a']}}, local: {localProfiles: true, profiles: {Fresh: ['b']}}});
  assert.deepEqual((await loadState(api)).profiles, {Fresh: ['b']});
});
test('save backs up profiles and falls back on sync failure', async () => {
  const f = fixture({failSync: true});
  assert.equal(await saveProfiles({Work: ['a']}, f.api), true);
  assert.equal(f.local.localProfiles, true); assert.deepEqual(f.local.profiles, {Work: ['a']});
  assert.deepEqual((await loadState(f.api)).profiles, {Work: ['a']});
});
test('successful sync clears local override without losing backup', async () => {
  const f = fixture({local: {localProfiles: true}});
  assert.equal(await saveProfiles({Work: ['a']}, f.api), false);
  assert.equal(f.local.localProfiles, false); assert.deepEqual(f.sync.profiles, f.local.profiles);
});
test('local save failure is reported', async () => {
  await assert.rejects(saveProfiles({Work: ['a']}, fixture({failLocal: true}).api), /Storage unavailable/);
});
test('profile switching keeps Always On and never changes apps', () => {
  const f = fixture(); const items = manageable(f.items, 'self');
  const changes = profileChanges(items, ['b'], ['a', 'c']);
  assert.deepEqual(changes.map(c => [c.item.id, c.enabled]), [['b', true]]);
  assert.equal(matchesProfile(items, ['a', 'c']), true);
  assert.equal(matchesProfile(items, ['a']), true);
  assert.equal(matchesProfile(items, ['b']), false);
});
test('toggle errors preserve actual state and report restricted extensions', async () => {
  const f = fixture({failId: 'a'});
  const results = await applyChanges([{item: f.items[0], enabled: false}, {item: f.items[2], enabled: false}], f.api);
  assert.equal(results.every(r => !r.ok), true); assert.equal(f.items[0].enabled, true);
  assert.deepEqual(f.calls, [['a', false]]);
});
test('pause/restore survives reload and preserves previously disabled items', async () => {
  const f = fixture();
  await pauseOrRestore(await loadState(f.api), f.api);
  assert.deepEqual(f.local.paused, ['a']); assert.equal(f.items[0].enabled, false);
  await pauseOrRestore(await loadState(f.api), f.api);
  assert.deepEqual(f.local.paused, []); assert.equal(f.items[0].enabled, true); assert.equal(f.items[1].enabled, false);
  assert.equal(f.items[2].enabled, true); assert.equal(f.items[3].enabled, true);
});
test('pause honors Always On when protection is enabled', async () => {
  const f = fixture({sync: {keepAlwaysOn: true, profiles: {__always_on: ['a']}}});
  await pauseOrRestore(await loadState(f.api), f.api); assert.deepEqual(f.calls, []);
});
test('failed pause is not recorded as successful', async () => {
  const f = fixture({failId: 'a'});
  const results = await pauseOrRestore(await loadState(f.api), f.api);
  assert.equal(results[0].ok, false); assert.deepEqual(f.local.paused, []);
});
test('failed restore remains retryable; removed extensions are forgotten', async () => {
  const f = fixture({local: {paused: ['b', 'removed']}, failId: 'b'});
  await pauseOrRestore(await loadState(f.api), f.api); assert.deepEqual(f.local.paused, ['b']);
});
test('pause never disables anything if snapshot cannot be saved', async () => {
  const f = fixture({failLocal: true});
  await assert.rejects(pauseOrRestore(await loadState(f.api), f.api), /Storage unavailable/);
  assert.deepEqual(f.calls, []);
});
test('search trims query and respects filter and enabled-first sorting', () => {
  const f = fixture();
  assert.deepEqual(visibleItems(f.items, '  ALP ').map(x => x.id), ['a']);
  assert.deepEqual(visibleItems(f.items, '', 'disabled').map(x => x.id), ['b']);
  assert.equal(visibleItems(f.items, '', 'all', true).at(-1).id, 'b');
});
test('profile names reject invalid/duplicate values and preserve normal names', () => {
  for (const name of ['', '   ', '__favorites', 'x'.repeat(61), 'Work']) assert.throws(() => validateName(name, {Work: []}));
  assert.equal(validateName(' Work ', {Work: []}, 'Work'), 'Work');
  assert.equal(validateName('<hello>', {}), '<hello>');
  assert.equal(profileLabel('constructor'), 'constructor');
  assert.equal(isReserved('constructor'), false);
  assert.equal(profileLabel('__favorites'), 'Favorites');
  assert.deepEqual(cleanProfiles({Work: ['a', null, 42, 'a'], bad: 'x'}), {Work: ['a']});
  assert.equal(Object.keys(defaults).length, 8);
});
test('search always respects On/Off/All filters, including empty and whitespace queries', () => {
  const items = fixture().items.filter(item => ['a', 'b'].includes(item.id));
  assert.deepEqual(visibleItems(items, ' beta ', 'enabled').map(item => item.id), []);
  assert.deepEqual(visibleItems(items, ' alpha ', 'disabled').map(item => item.id), []);
  assert.deepEqual(visibleItems(items, 'a', 'enabled').map(item => item.id), ['a']);
  assert.deepEqual(visibleItems(items, 'a', 'disabled').map(item => item.id), ['b']);
  assert.deepEqual(visibleItems(items, 'a', 'all').map(item => item.id), ['a', 'b']);
  assert.deepEqual(visibleItems(items, '', 'enabled').map(item => item.id), ['a']);
  assert.deepEqual(visibleItems(items, '   ', 'disabled').map(item => item.id), ['b']);
});
