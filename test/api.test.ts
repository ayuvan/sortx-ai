// Calls the real API routes and checks that replies have exactly the agreed fields.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, handleError, normalizeAiItem } from '../app.ts';
import { INITIAL_GUIDE_ITEMS } from '../src/data/guideItems.ts';
import { isUnidentified } from '../src/utils/wasteSearch.ts';
import { createMemoryDatabase } from './memoryDatabase.ts';

const db = createMemoryDatabase(INITIAL_GUIDE_ITEMS);
let server: Server;
let baseUrl: string;

before(async () => {
  process.env.REVIEW_KEY = 'test-only-key';
  delete process.env.GEMINI_API_KEY; // tests must never call the paid AI
  const app = createApp(db);
  app.use(handleError); // server.ts adds this last too
  server = app.listen(0); // port 0 means any free port
  await once(server, 'listening');
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

async function get(path: string) {
  const response = await fetch(baseUrl + path);
  return { status: response.status, body: await response.json() };
}

async function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  const response = await fetch(baseUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function search(text: string) {
  return get(`/api/search?q=${encodeURIComponent(text)}`);
}

function assertError(reply: { status: number; body: any }, status: number) {
  assert.equal(reply.status, status);
  assert.deepEqual(Object.keys(reply.body), ['error']);
  assert.deepEqual(Object.keys(reply.body.error), ['code', 'message']);
}

test('found has exactly the agreed fields', async () => {
  const { status, body } = await search('newspaper');
  assert.equal(status, 200);
  assert.deepEqual(body, {
    status: 'found',
    item: { id: 'newspaper', name: 'Newspaper', verified: false },
    result: {
      bin: 'dry',
      colour: 'blue',
      reason: 'Clean dry newspaper is recyclable paper fibre.',
      prepare: 'Keep it dry and flat, away from food grease or moisture.',
      warning: null,
      source_name: null,
      source_url: null,
    },
  });
});

test('question has exactly the agreed fields', async () => {
  const { body } = await search('pizza box');
  assert.deepEqual(body, {
    status: 'question',
    item: { id: 'pizza-box', name: 'Pizza box', verified: false },
    question: 'Is it greasy?',
    options: [
      { answer: 'clean', label: 'Clean and dry' },
      { answer: 'greasy', label: 'Greasy or food-stained' },
    ],
  });
  assert.deepEqual((await get('/api/items/pizza-box/result')).body, body);
});

test('choose lists at most 5 matches with only id and name', async () => {
  const { body } = await search('glass');
  assert.deepEqual(Object.keys(body), ['status', 'matches']);
  assert.equal(body.status, 'choose');
  assert.ok(body.matches.length >= 1 && body.matches.length <= 5);
  for (const match of body.matches) assert.deepEqual(Object.keys(match), ['id', 'name']);
});

test('unknown has no item when nothing matched', async () => {
  const { body } = await search('thermocol plate');
  assert.deepEqual(Object.keys(body), ['status', 'query', 'message']);
  assert.equal(body.status, 'unknown');
  assert.equal(body.query, 'thermocol plate');
});

test('unknown includes the item when its bin is not settled, but never a bin', async () => {
  for (const path of ['/api/search?q=coconut%20shell', '/api/items/pizza-box/result?answer=greasy']) {
    const { status, body } = await get(path);
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ['status', 'query', 'message', 'item']);
    assert.equal(body.status, 'unknown');
  }
});

test('answering the question gives a result', async () => {
  const { body } = await get('/api/items/pizza-box/result?answer=clean');
  assert.equal(body.status, 'found');
  assert.equal(body.result.bin, 'dry');
});

test('bad requests give JSON errors', async () => {
  assertError(await get('/api/search'), 400);
  assertError(await search('???'), 400);
  assertError(await search('a'.repeat(81)), 400);
  assertError(await get('/api/items/pizza-box/result?answer=bogus'), 400);
  assertError(await get('/api/items/newspaper/result?answer=clean'), 400);
  assertError(await get('/api/items/not-an-item/result'), 404);
  assertError(await get('/api/not-a-route'), 404);
  assertError(await get('/api/reports'), 401);
});

test('an unlabelled container never gets the bin of the container', async () => {
  const { body } = await search('unlabelled plastic bottle');
  assert.equal(body.status, 'unknown');
  assert.match(body.message, /Do not open/);
});

test('a hazardous item hidden in a longer search is never lost', async () => {
  const { body } = await search('broken glass tubelight');
  assert.equal(body.status, 'choose');
  assert.ok(body.matches.some((match: { id: string }) => match.id === 'broken-tube-light'));
});

test('Tamil letters are searched, not treated as empty', async () => {
  const { status, body } = await search('தேங்காய்');
  assert.equal(status, 200);
  assert.equal(body.status, 'unknown');
});

test('demo path: report, approve, then found but still not verified', async () => {
  const sent = await post('/api/reports', { type: 'missing', item_text: 'thermocol plate' });
  assert.equal(sent.status, 201);

  const key = { 'x-review-key': 'test-only-key' };
  const approved = await post(
    `/api/reports/${sent.body.report.id}/approve`,
    {
      name: 'Thermocol plate',
      aliases: [],
      bin: 'dry',
      reason: 'Test reason',
      prepare: 'Test step',
      warning: null,
      source_name: 'Test source',
      source_url: 'https://example.org/',
    },
    key
  );
  assert.equal(approved.status, 200);

  const { body } = await search('thermocol plate');
  assert.equal(body.status, 'found');
  assert.equal(body.item.verified, false);
  assert.equal(body.result.source_url, 'https://example.org/');
});

test('a report can be reviewed only once', async () => {
  const key = { 'x-review-key': 'test-only-key' };
  const sent = await post('/api/reports', { type: 'wrong', item_text: 'Newspaper', item_id: 'newspaper' });
  const path = `/api/reports/${sent.body.report.id}/reject`;
  assert.equal((await post(path, {}, key)).status, 200);
  assertError(await post(path, {}, key), 409);
  assertError(await post('/api/reports/999/reject', {}, key), 404);
});

test('a database failure gives a JSON 500 without details', async (t) => {
  t.mock.method(console, 'error', () => {}); // keep the test output clean
  t.mock.method(db, 'getItems', async () => {
    throw new Error('secret database detail');
  });
  const reply = await search('newspaper');
  assertError(reply, 500);
  assert.doesNotMatch(JSON.stringify(reply.body), /secret/);
});

test('AI routes give a JSON error when no key is set', async () => {
  assertError(await post('/api/classify', { item: 'old toy' }), 503);
  assertError(await post('/api/classify-batch', { items: ['old toy'] }), 503);
});

test('the AI is never asked about something unidentified', async () => {
  assertError(await post('/api/classify', { item: 'unlabelled white powder' }), 400);
  assertError(await post('/api/classify-batch', { items: ['unknown liquid'] }), 400);

  // The page hides its AI button when the search text or the item's name is unidentified.
  const { body } = await search('blue powder');
  assert.equal(isUnidentified(body.item.name), true);
  assert.equal(isUnidentified('coconut shell'), false);
});

test('the AI may choose any of our bins, but the code never chooses for it', () => {
  assert.equal(normalizeAiItem({ category: 'special', confidence: 40 }, 'old toy', '1')?.category, 'special');
  assert.equal(normalizeAiItem({ category: 'special', confidence: 40 }, 'old toy', '1')?.confidence, 40);
  assert.equal(normalizeAiItem({ category: 'not sure' }, 'old toy', '1'), null);
  assert.equal(normalizeAiItem({}, 'old toy', '1'), null);
});
