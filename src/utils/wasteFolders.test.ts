import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CATALOG_ITEMS } from '../data/wasteCatalog';
import {
  FOLDER_AUTO_CLOSE_DELAY_MS,
  FOLDER_CARDS_RETRACT_MS,
  WASTE_FOLDERS,
  WASTE_FOLDER_ORDER,
  getFolderItems,
  getFolderVisualState,
  getUnknownGuideEntries,
  getVisibleFolderIds,
  transitionCloseFolder,
  transitionOpenFolder,
  transitionRetractFolder,
} from './wasteFolders';

test('defines exactly 5 folders: dry, wet, sanitary, special, and unknown', () => {
  assert.equal(WASTE_FOLDERS.length, 5);
  assert.deepEqual(
    WASTE_FOLDERS.map((f) => f.id),
    ['dry', 'wet', 'sanitary', 'special', 'unknown']
  );
  assert.deepEqual([...WASTE_FOLDER_ORDER], ['dry', 'wet', 'sanitary', 'special', 'unknown']);
});

test('getFolderItems partitions all 26 catalog items accurately across the 4 bin folders', () => {
  const empty = new Set<string>();
  assert.equal(getFolderItems('dry', ALL_CATALOG_ITEMS, empty, 'all').length, 10);
  assert.equal(getFolderItems('wet', ALL_CATALOG_ITEMS, empty, 'all').length, 10);
  assert.equal(getFolderItems('sanitary', ALL_CATALOG_ITEMS, empty, 'all').length, 2);
  assert.equal(getFolderItems('special', ALL_CATALOG_ITEMS, empty, 'all').length, 4);
  assert.equal(getFolderItems('unknown', ALL_CATALOG_ITEMS, empty, 'all').length, 0);

  const sorted = new Set(['pet-bottle', 'banana-peel']);
  assert.equal(getFolderItems('dry', ALL_CATALOG_ITEMS, sorted, 'remaining').length, 9);
  assert.equal(getFolderItems('wet', ALL_CATALOG_ITEMS, sorted, 'remaining').length, 9);
});

test('getUnknownGuideEntries returns real unsettled bin:null items from the guide', () => {
  const entries = getUnknownGuideEntries();
  assert.ok(entries.length >= 4, 'expected multiple real unsettled items in Unknown folder');
  const names = entries.map((e) => e.name.toLowerCase());
  assert.ok(names.some((n) => n.includes('blue powder')));
  assert.ok(names.some((n) => n.includes('bandage')));
  assert.ok(names.some((n) => n.includes('face mask')));
});

test('getVisibleFolderIds respects catalog filter tabs', () => {
  assert.deepEqual(getVisibleFolderIds('all'), ['dry', 'wet', 'sanitary', 'special', 'unknown']);
  assert.deepEqual(getVisibleFolderIds('dry'), ['dry']);
  assert.deepEqual(getVisibleFolderIds('wet'), ['wet']);
  assert.deepEqual(getVisibleFolderIds('sanitary'), ['sanitary']);
  assert.deepEqual(getVisibleFolderIds('special'), ['special']);
  assert.deepEqual(getVisibleFolderIds('unknown'), ['unknown']);
  assert.deepEqual(getVisibleFolderIds('remaining'), ['dry', 'wet', 'sanitary', 'special', 'unknown']);
});

test('folder close lifecycle waits ~1s then retracts cards before closing flap', () => {
  assert.equal(FOLDER_AUTO_CLOSE_DELAY_MS, 1000);
  assert.ok(FOLDER_CARDS_RETRACT_MS >= 400);

  // Open dry
  const opened = transitionOpenFolder({}, 'dry');
  assert.equal(getFolderVisualState(opened.next, 'dry'), 'open');
  assert.deepEqual(opened.startedRetracting, []);

  // Mouse leaves -> retracting (cards return while flap remains open)
  const retracting = transitionRetractFolder(opened.next, 'dry');
  assert.equal(getFolderVisualState(retracting, 'dry'), 'retracting');

  // Re-hover while retracting -> opens right back up cleanly
  const reopened = transitionOpenFolder(retracting, 'dry');
  assert.equal(getFolderVisualState(reopened.next, 'dry'), 'open');

  // Switching directly to wet retracts dry while opening wet
  const switched = transitionOpenFolder(reopened.next, 'wet');
  assert.equal(getFolderVisualState(switched.next, 'wet'), 'open');
  assert.equal(getFolderVisualState(switched.next, 'dry'), 'retracting');
  assert.deepEqual(switched.startedRetracting, ['dry']);

  // Cannot close an open folder directly without retracting first
  const ignoredClose = transitionCloseFolder(switched.next, 'wet');
  assert.equal(getFolderVisualState(ignoredClose, 'wet'), 'open');

  // Retract finish closes dry cleanly
  const dryClosed = transitionCloseFolder(switched.next, 'dry');
  assert.equal(getFolderVisualState(dryClosed, 'dry'), 'closed');
  assert.equal(getFolderVisualState(dryClosed, 'wet'), 'open');
});

