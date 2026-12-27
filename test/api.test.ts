// Calls the real API routes and checks that replies have exactly the agreed fields.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buildPhotoReply, createApp, getPhotoType, handleError, normalizeAiItem, withTimeLimit } from '../app.ts';
import { INITIAL_GUIDE_ITEMS } from '../src/data/guideItems.ts';
import { isUnidentified } from '../src/utils/wasteSearch.ts';
import { connectDatabase, withItemCache } from '../db.ts';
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

async function get(path: string, headers: Record<string, string> = {}) {
  const response = await fetch(baseUrl + path, { headers });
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
    item: { id: 'newspaper', name: 'Newspaper', verified: true },
    result: {
      bin: 'dry',
      colour: 'blue',
      reason: 'Clean dry newspaper is recyclable paper fibre.',
      prepare: 'Keep it dry and flat, away from food grease or moisture.',
      warning: null,
      source_name: 'Chennai Solid Waste Management Bye-Laws 2019, Schedule II',
      source_url: 'https://chennaicorporation.gov.in/images/swm_go.pdf#page=21',
    },
  });
});

test('an item without a source sends null for the source name and link', async () => {
  const { body } = await search('paper cup');
  assert.equal(body.result.source_name, null);
  assert.equal(body.result.source_url, null);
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
  const { body } = await search('leather belt');
  assert.deepEqual(Object.keys(body), ['status', 'query', 'message']);
  assert.equal(body.status, 'unknown');
  assert.equal(body.query, 'leather belt');
});

test('unknown includes the item when its bin is not settled, but never a bin', async () => {
  for (const path of ['/api/search?q=thermocol', '/api/items/pizza-box/result?answer=greasy']) {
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

const reviewerKey = { 'x-review-key': 'test-only-key' };
const approval = {
  name: 'Leather belt',
  aliases: ['old belt'],
  bin: 'dry',
  reason: 'Test reason',
  prepare: 'Test step',
  warning: null,
  source_name: 'Test source',
  source_url: 'https://example.org/',
};

// Sends a report and returns its id, which only reviewers can see.
async function addReport(report: object): Promise<string> {
  const sent = await post('/api/reports', report);
  assert.equal(sent.status, 201);
  assert.deepEqual(sent.body, { ok: true });
  return (await db.listReports('pending')).at(-1)!.id;
}

test('demo path: report, approve, then found but still not verified', async () => {
  const id = await addReport({ type: 'missing', item_text: 'leather belt' });
  const approved = await post(`/api/reports/${id}/approve`, approval, reviewerKey);
  assert.equal(approved.status, 200);
  assert.deepEqual(approved.body, { ok: true });

  const { body } = await search('old belt');
  assert.equal(body.status, 'found');
  assert.equal(body.item.verified, false);
  assert.equal(body.result.source_url, 'https://example.org/');
});

test('the report list has exactly the agreed fields, oldest first', async () => {
  const first = await addReport({ type: 'missing', item_text: 'first' });
  const second = await addReport({ type: 'wrong', item_text: 'Newspaper', item_id: 'newspaper', note: 'hi' });
  const { status, body } = await get('/api/reports?status=pending', reviewerKey);
  assert.equal(status, 200);
  assert.deepEqual(body.reports.map((r: { id: string }) => r.id), [first, second]);
  const { created_at, ...rest } = body.reports[1];
  assert.match(created_at, /Z$/);
  assert.deepEqual(rest, {
    id: second,
    type: 'wrong',
    item_text: 'Newspaper',
    item_id: 'newspaper',
    note: 'hi',
    status: 'pending',
    reviewed_at: null,
  });
  for (const id of [first, second]) {
    assert.deepEqual((await post(`/api/reports/${id}/reject`, undefined, reviewerKey)).body, { ok: true });
  }
});

test('a report can be reviewed only once', async () => {
  const id = await addReport({ type: 'missing', item_text: 'once' });
  assert.equal((await post(`/api/reports/${id}/reject`, undefined, reviewerKey)).status, 200);
  assertError(await post(`/api/reports/${id}/reject`, undefined, reviewerKey), 409);
  assertError(await post(`/api/reports/${id}/approve`, approval, reviewerKey), 409);
  assertError(await post('/api/reports/999/reject', undefined, reviewerKey), 404);
});

test('approve refuses names that belong to another item, and question items', async () => {
  const id = await addReport({ type: 'missing', item_text: 'cell' });
  const path = `/api/reports/${id}/approve`;
  assertError(await post(path, { ...approval, name: 'Newspapers', aliases: [] }, reviewerKey), 409);
  assertError(await post(path, { ...approval, name: 'Power cell', aliases: ['Batteries'] }, reviewerKey), 409);

  const pizza = await addReport({ type: 'wrong', item_text: 'Pizza box', item_id: 'pizza-box' });
  const reply = await post(`/api/reports/${pizza}/approve`, { ...approval, name: 'Pizza box', aliases: [] }, reviewerKey);
  assertError(reply, 409);
  assert.equal(reply.body.error.code, 'QUESTION_ITEM_LOCKED');
});

test('approving a correction may keep the same name', async () => {
  const id = await addReport({ type: 'wrong', item_text: 'Newspaper', item_id: 'newspaper' });
  const reply = await post(`/api/reports/${id}/approve`, { ...approval, name: 'Newspaper', aliases: [] }, reviewerKey);
  assert.equal(reply.status, 200);
  assert.equal((await search('newspaper')).body.result.reason, 'Test reason');
});

test('bad reports and approvals are refused', async () => {
  assertError(await post('/api/reports', { type: 'other', item_text: 'x' }), 400);
  assertError(await post('/api/reports', { type: 'missing', item_text: ' ' }), 400);
  assertError(await post('/api/reports', { type: 'missing', item_text: 'a'.repeat(81) }), 400);
  assertError(await post('/api/reports', { type: 'missing', item_text: 'x', note: 'a'.repeat(301) }), 400);
  assertError(await post('/api/reports', { type: 'missing', item_text: 'x', note: 'a'.repeat(200_000) }), 400);
  assertError(await post('/api/reports', { type: 'wrong', item_text: 'x' }), 400);
  assertError(await post('/api/reports', { type: 'wrong', item_text: 'x', item_id: 'no-such-item' }), 404);

  const id = await addReport({ type: 'missing', item_text: 'x' });
  const path = `/api/reports/${id}/approve`;
  for (const change of [{ name: '' }, { bin: '' }, { bin: 'blue' }, { reason: '' }, { prepare: '' }, { source_name: '' }, { source_url: 'http://example.org' }, { source_url: 'https://' }]) {
    assertError(await post(path, { ...approval, name: 'Something new', aliases: [], ...change }, reviewerKey), 400);
  }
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
  // A misspelling must not get around the rule.
  assert.equal((await search('unlabeld plastic bottle')).body.status, 'unknown');
  assertError(await post('/api/classify', { item: 'unkown liquid' }), 400);
});

test('the AI may choose any of our bins, but the code never chooses for it', () => {
  assert.equal(normalizeAiItem({ category: 'special' }, 'old toy', '1')?.category, 'special');
  assert.equal(normalizeAiItem({ category: 'not_sure' }, 'old toy', '1'), null);
  assert.equal(normalizeAiItem({}, 'old toy', '1'), null);
});

// These two use up a limit, so each gets its own server.
async function startFreshServer() {
  const app = createApp(createMemoryDatabase(INITIAL_GUIDE_ITEMS));
  app.use(handleError);
  const fresh = app.listen(0);
  await once(fresh, 'listening');
  return { fresh, url: `http://localhost:${(fresh.address() as AddressInfo).port}/api/reports` };
}

test('too many wrong reviewer keys are blocked', async () => {
  const { fresh, url } = await startFreshServer();
  try {
    for (let i = 0; i < 10; i++) {
      assert.equal((await fetch(url, { headers: { 'x-review-key': 'wrong' } })).status, 401);
    }
    const blocked = await fetch(url, { headers: reviewerKey }); // even the right key must wait
    assertError({ status: blocked.status, body: await blocked.json() }, 429);
  } finally {
    fresh.close();
  }
});

test('too many reports are blocked', async () => {
  const { fresh, url } = await startFreshServer();
  const options = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'missing', item_text: 'x' }),
  };
  try {
    for (let i = 0; i < 20; i++) assert.equal((await fetch(url, options)).status, 201);
    const blocked = await fetch(url, options);
    assertError({ status: blocked.status, body: await blocked.json() }, 429);
  } finally {
    fresh.close();
  }
});

test('a slow AI request is given up, and a quick one is returned', async () => {
  const neverFinishes = new Promise(() => {});
  await assert.rejects(withTimeLimit(neverFinishes, 20), /Took too long/);
  assert.equal(await withTimeLimit(Promise.resolve('dry'), 1000), 'dry');
});

test('a typo gives suggestions, never a bin', async () => {
  const typos = { newspapr: 'newspaper', bateri: 'used-battery', nwespaper: 'newspaper', dipaer: 'used-diaper' };
  for (const [typed, id] of Object.entries(typos)) {
    const { body } = await search(typed);
    assert.equal(body.status, 'choose', typed);
    assert.ok(body.matches.some((match: { id: string }) => match.id === id), typed);
  }
  // The battery must not be lost behind the box.
  const { body } = await search('bateri box');
  assert.ok(body.matches.some((match: { id: string }) => match.id === 'used-battery'));
});

test('gibberish and new items stay unknown', async () => {
  for (const text of ['asdfgh qwrt', 'blorptang', 'umbrella', 'candle', 'guitar']) {
    assert.equal((await search(text)).body.status, 'unknown', text);
  }
});

test('the guide, not the AI, chooses the bin for a photo', () => {
  const found = buildPhotoReply(INITIAL_GUIDE_ITEMS, ['Newspaper']);
  assert.deepEqual(Object.keys(found), ['name', 'guide']);
  assert.equal(found.name, 'Newspaper');
  assert.equal(found.guide.status, 'found');
  assert.equal(buildPhotoReply(INITIAL_GUIDE_ITEMS, ['Pizza box']).guide.status, 'question');
  assert.equal(buildPhotoReply(INITIAL_GUIDE_ITEMS, ['Unlabelled packet']).guide.status, 'unknown');
  for (const unclear of ['not_sure', 'Not sure', '', '???']) {
    const reply = buildPhotoReply(INITIAL_GUIDE_ITEMS, [unclear]);
    assert.equal(reply.name, null);
    assert.equal(reply.guide.status, 'unknown');
  }
});

test('only real photos of a sensible size are accepted', async () => {
  const sendPhoto = async (body: Buffer | string, type = 'image/jpeg') => {
    const response = await fetch(baseUrl + '/api/photo', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: body as BodyInit,
    });
    return { status: response.status, body: await response.json() };
  };
  const jpegStart = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  assert.equal(getPhotoType(jpegStart), 'image/jpeg');
  assertError(await sendPhoto('this is not a photo'), 400);
  assertError(await sendPhoto('{"photo":"x"}', 'application/json'), 400);
  assertError(await sendPhoto(''), 400);
  assertError(await sendPhoto(Buffer.concat([jpegStart, Buffer.alloc(9 * 1024 * 1024)])), 400);
  assertError(await sendPhoto(jpegStart), 503); // a photo, but tests have no AI key
});

test('items are read once, then again after an approval or a failed read', async () => {
  const memory = createMemoryDatabase(INITIAL_GUIDE_ITEMS);
  let reads = 0;
  let broken = true;
  const cached = withItemCache({
    ...memory,
    async getItems() {
      reads += 1;
      if (broken) throw new Error('database is down');
      return memory.getItems();
    },
  });

  await assert.rejects(cached.getItems());
  broken = false;
  await cached.getItems();
  await cached.getItems();
  assert.equal(reads, 2); // the failed read, then one good read used twice

  const report = await cached.addReport({ type: 'missing', item_text: 'Umbrella', item_id: null, note: '' });
  const umbrella = { ...INITIAL_GUIDE_ITEMS[0], id: 'umbrella', name: 'Umbrella', aliases: [] };
  assert.equal(await cached.approveReport(report.id, umbrella), 'ok');
  assert.ok((await cached.getItems()).some((item) => item.id === 'umbrella'));
  assert.equal(reads, 3);
});

test('missing keys stop the server unless sample data is asked for', async () => {
  const names = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'USE_SAMPLE_DATA'];
  const before = names.map((name) => process.env[name]);
  try {
    names.forEach((name) => delete process.env[name]);
    assert.throws(() => connectDatabase(), /SUPABASE_URL or SUPABASE_SERVICE_KEY is missing/);
    process.env.USE_SAMPLE_DATA = '1';
    assert.equal((await connectDatabase().getItems()).length, INITIAL_GUIDE_ITEMS.length);
  } finally {
    names.forEach((name, i) => {
      if (before[i] === undefined) delete process.env[name];
      else process.env[name] = before[i];
    });
  }
});

// npm start runs plain Node, which needs ".ts" in every import. The test runner does not,
// so without this check a missing ".ts" passes all tests and then stops the live site.
test('plain Node can load the server code', () => {
  execFileSync(process.execPath, ['--input-type=module', '-e', "await import('./app.ts'); await import('./db.ts');"], {
    env: { ...process.env, NODE_OPTIONS: '' },
    stdio: 'pipe',
  });
});

test('a photo of several items offers a button for each one in the guide', () => {
  const reply = buildPhotoReply(INITIAL_GUIDE_ITEMS, ['Newspaper', 'Banana peel', 'umbrella', 'newspaper', 'not_sure']);
  assert.equal(reply.name, 'Newspaper, Banana peel, umbrella');
  assert.deepEqual(reply.guide, {
    status: 'choose',
    matches: [{ id: 'newspaper', name: 'Newspaper' }, { id: 'banana-peel', name: 'Banana peel' }],
  });
});

test('several items that are not in the guide get no bin and no AI estimate', () => {
  const reply = buildPhotoReply(INITIAL_GUIDE_ITEMS, ['umbrella', 'leather belt']);
  assert.equal(reply.name, null); // the page only asks the AI for a bin when there is a name
  assert.equal(reply.guide.status, 'unknown');
  assert.match(JSON.stringify(reply.guide), /umbrella, leather belt/);
});

test('a photo reply never has more than 5 items or a name over 80 letters', () => {
  const reply = buildPhotoReply(INITIAL_GUIDE_ITEMS, INITIAL_GUIDE_ITEMS.map((item) => item.name));
  assert.equal(reply.guide.status, 'choose');
  if (reply.guide.status === 'choose') assert.equal(reply.guide.matches.length, 5);
  assert.ok(reply.name && reply.name.length <= 80);
  assert.equal(buildPhotoReply(INITIAL_GUIDE_ITEMS, []).name, null);
});
