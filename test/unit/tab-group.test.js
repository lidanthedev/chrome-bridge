/**
 * Tabs the bridge opens go into one "Chrome Bridge" group per window, like
 * Claude in Chrome. The group is found again by title; any refusal (popup
 * window, missing API) leaves the tab ungrouped without failing the command.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupOwnTab, GROUP_TITLE } from '../../extension/lib/tab-group.js';

function fakeChrome(existing = []) {
  const calls = { group: [], update: [] };
  globalThis.chrome = {
    tabGroups: {
      query: async (q) => existing.filter((g) => g.windowId === q.windowId && g.title === q.title),
      update: async (id, props) => { calls.update.push([id, props]); },
    },
    tabs: { group: async (o) => { calls.group.push(o); return o.groupId ?? 42; } },
  };
  return calls;
}

test('groupOwnTab: first tab in a window creates the titled group', async () => {
  const calls = fakeChrome();
  await groupOwnTab({ id: 7, windowId: 1 });
  assert.deepEqual(calls.group, [{ tabIds: 7, createProperties: { windowId: 1 } }]);
  assert.equal(calls.update[0][0], 42);
  assert.equal(calls.update[0][1].title, GROUP_TITLE);
});

test('groupOwnTab: later tabs join the existing group of their window', async () => {
  const calls = fakeChrome([{ id: 5, windowId: 1, title: GROUP_TITLE }, { id: 6, windowId: 2, title: GROUP_TITLE }]);
  await groupOwnTab({ id: 8, windowId: 2 });
  assert.deepEqual(calls.group, [{ groupId: 6, tabIds: 8 }]);
  assert.equal(calls.update.length, 0);
});

test('groupOwnTab: a refusal never throws', async () => {
  fakeChrome();
  globalThis.chrome.tabs.group = async () => { throw new Error('Tabs can only be moved to and from normal windows.'); };
  await groupOwnTab({ id: 9, windowId: 3 });
  delete globalThis.chrome.tabGroups;
  await groupOwnTab({ id: 9, windowId: 3 });
  await groupOwnTab(undefined);
});
