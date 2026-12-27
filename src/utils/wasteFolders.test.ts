import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CATALOG_ITEMS } from '../data/wasteCatalog';
import {
  WASTE_FOLDERS,
  WASTE_FOLDER_ORDER,
  getFolderItems,
  getUnknownGuideEntries,
  getVisibleFolderIds,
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
