import assert from 'node:assert/strict';
import test from 'node:test';
import type { WasteItem } from '../data/wasteCatalog.ts';
import {
  buildAiApiUrl,
  checkAiBackendHealth,
  classifyWasteBatch,
  classifyWasteItem,
} from './wasteAiClient.ts';

const SAMPLE_ITEM: WasteItem = {
  id: 'custom-1',
  name: 'Greasy Pizza Box',
  category: 'wet',
  stream: 'Food Organics',
  weightGrams: 180,
  meshKind: 'custom-parcel',
  primaryColor: '#3ca374',
  secondaryColor: '#1b573b',
  confidence: 96.2,
  spectralSignature: 'Oil-saturated cellulose fiber',
  preparationTip: 'Tear off clean top lid for dry waste if unsoiled.',
  landfillTime: '2 months',
  recoveryOutcome: 'Composted with brown carbon feedstock',
  co2SavedKg: 0.14,
  energySavedKwh: 0.12,
  waterSavedLiters: 1.4,
  compostYieldGrams: 75,
  methanePreventedGrams: 8.2,
  isCustom: true,
};

test('buildAiApiUrl resolves same-origin and external base URLs cleanly', () => {
  assert.equal(buildAiApiUrl('/api/classify', ''), '/api/classify');
  assert.equal(buildAiApiUrl('api/classify', 'https://ai.datadynamos.test/'), 'https://ai.datadynamos.test/api/classify');
  assert.equal(buildAiApiUrl('/api/classify-batch', 'https://ai.datadynamos.test///'), 'https://ai.datadynamos.test/api/classify-batch');
});

test('classifyWasteItem posts to configured backend and returns typed WasteItem', async () => {
  let calledUrl = '';
  let calledBody = '';
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calledUrl = String(input);
    calledBody = String(init?.body ?? '');
    return new Response(JSON.stringify({ item: SAMPLE_ITEM }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await classifyWasteItem('greasy pizza box', {
    baseUrl: 'https://backend.example.com/',
    fetchImpl: fakeFetch,
  });

  assert.equal(calledUrl, 'https://backend.example.com/api/classify');
  assert.deepEqual(JSON.parse(calledBody), { item: 'greasy pizza box' });
  assert.equal(result.ok, true);
  assert.equal(result.data?.name, 'Greasy Pizza Box');
  assert.equal(result.data?.category, 'wet');
});

test('classifyWasteItem surfaces backend errors without throwing', async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ error: 'Upstream AI overloaded' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const result = await classifyWasteItem('foil tray', { fetchImpl: fakeFetch });
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
  assert.equal(result.error, 'Upstream AI overloaded');
});

test('classifyWasteBatch posts array payload and returns WasteItem[]', async () => {
  let calledBody = '';
  const fakeFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    calledBody = String(init?.body ?? '');
    return new Response(JSON.stringify({ items: [SAMPLE_ITEM] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await classifyWasteBatch(['greasy pizza box'], {
    baseUrl: 'https://backend.example.com',
    fetchImpl: fakeFetch,
  });

  assert.deepEqual(JSON.parse(calledBody), { items: ['greasy pizza box'] });
  assert.equal(result.ok, true);
  assert.equal(result.data?.length, 1);
});

test('checkAiBackendHealth parses health response', async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ ok: true, aiConfigured: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;

  const result = await checkAiBackendHealth({ fetchImpl: fakeFetch });
  assert.equal(result.ok, true);
  assert.equal(result.data?.aiConfigured, true);
});
