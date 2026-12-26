import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseJsonWasteFile,
  parseTxtWasteFile,
  parseWasteUploadFile,
  SAMPLE_JSON_CONTENT,
  SAMPLE_TXT_CONTENT,
} from './wasteFileParser';

test('parseTxtWasteFile ignores comments, blanks, bullets, and matches catalog aliases', () => {
  const input = `
  # Weekly sorting bag
  - Plastic PET Bottle
  * banana peel
  1. Soda Can
  Coffee Grounds, Cardboard Box
  Greasy pizza box
  `;
  const result = parseTxtWasteFile(input);
  assert.equal(result.error, undefined);
  assert.equal(result.matchedItems.length, 5);
  assert.equal(result.unknownEntries.length, 1);
  assert.equal(result.unknownEntries[0].rawName, 'Greasy pizza box');
  assert.ok(result.matchedItems.some((i) => i.category === 'dry'));
  assert.ok(result.matchedItems.some((i) => i.category === 'wet'));
});

test('parseJsonWasteFile supports array of strings, objects, and wrapper items key', () => {
  const fromStrings = parseJsonWasteFile('["Plastic PET Bottle", "Apple Core"]');
  assert.equal(fromStrings.error, undefined);
  assert.equal(fromStrings.matchedItems.length, 2);

  const fromWrapper = parseJsonWasteFile(SAMPLE_JSON_CONTENT);
  assert.equal(fromWrapper.error, undefined);
  assert.equal(fromWrapper.matchedItems.length, 5);
  assert.equal(fromWrapper.explicitCustomItems.length, 1);
  assert.equal(fromWrapper.explicitCustomItems[0].category, 'wet');
  assert.equal(fromWrapper.unknownEntries.length, 0);
});

test('parseJsonWasteFile reports clear errors on invalid JSON or wrong shape', () => {
  const badJson = parseJsonWasteFile('{broken');
  assert.ok(badJson.error?.includes('Invalid JSON'));

  const wrongShape = parseJsonWasteFile('{"hello":"world"}');
  assert.ok(wrongShape.error?.includes('items'));
});

test('parseWasteUploadFile handles sample txt content cleanly', () => {
  const res = parseWasteUploadFile('sample.txt', SAMPLE_TXT_CONTENT);
  assert.equal(res.error, undefined);
  assert.equal(res.matchedItems.length, 8);
  assert.equal(res.unknownEntries.length, 0);
});
