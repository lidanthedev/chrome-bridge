/**
 * Tabs the bridge opens go into one Chrome tab group per window, the way
 * Claude in Chrome and ChatGPT's agent keep their tabs apart from the user's.
 * The group is found again by title, so nothing has to survive a service
 * worker restart.
 */
import { tabEdit } from './tab-edit.js';

export const GROUP_TITLE = 'Chrome Bridge';
const GROUP_COLOR = 'orange';

// One at a time: two tabs opened together would otherwise both miss the group and make two.
let queue = Promise.resolve();

export function groupOwnTab(tab) {
  queue = queue.then(() => addToGroup(tab));
  return queue;
}

async function addToGroup(tab) {
  if (tab?.id == null || tab.windowId == null) return;
  try {
    const [group] = await chrome.tabGroups.query({ windowId: tab.windowId, title: GROUP_TITLE });
    if (group) {
      await tabEdit(() => chrome.tabs.group({ groupId: group.id, tabIds: tab.id }));
      return;
    }
    const groupId = await tabEdit(() => chrome.tabs.group({ tabIds: tab.id, createProperties: { windowId: tab.windowId } }));
    await chrome.tabGroups.update(groupId, { title: GROUP_TITLE, color: GROUP_COLOR });
  } catch {
    // The group is cosmetic: a popup or app window refuses groups, and that must not fail the command.
  }
}
