import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_GUIDE_ITEMS, type GuideItem } from '../data/guideItems';
import { findTakenName, resolveItemResult, searchGuideItems } from './wasteSearch';

// CLAUDE.md Section 8 — All 20 test items
test('Section 8: all 20 guide test items resolve as specified', () => {
  const cases: Array<{
    q: string;
    check: (res: ReturnType<typeof searchGuideItems>) => void;
  }> = [
    {
      q: 'vegetable peels',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'wet');
      },
    },
    {
      q: 'leftover rice',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'wet');
      },
    },
    {
      q: 'newspaper',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'dry');
          assert.equal(r.result.colour, 'blue');
        }
      },
    },
    {
      q: 'empty plastic bottle',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'dry');
      },
    },
    {
      q: 'metal drink can',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'dry');
      },
    },
    {
      q: 'used sanitary pad',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'sanitary');
          assert.equal(r.result.colour, 'red');
          assert.match(r.result.prepare.toLowerCase(), /wrap/);
        }
      },
    },
    {
      q: 'used diaper',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'sanitary');
          assert.match(r.result.prepare.toLowerCase(), /wrap/);
        }
      },
    },
    {
      q: 'used battery',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'special');
          assert.equal(r.result.colour, 'black');
        }
      },
    },
    {
      q: 'expired tablets',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'special');
      },
    },
    {
      q: 'old phone charger',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'special');
      },
    },
    {
      q: 'pizza box',
      check: (r) => {
        assert.equal(r.status, 'question');
        if (r.status === 'question') {
          assert.match(r.question.toLowerCase(), /greasy/);
          const pizzaItem = INITIAL_GUIDE_ITEMS.find((i) => i.id === 'pizza-box')!;
          const cleanRes = resolveItemResult(pizzaItem, 'clean');
          assert.equal(cleanRes.status, 'found');
          if (cleanRes.status === 'found') assert.equal(cleanRes.result.bin, 'dry');
          const greasyRes = resolveItemResult(pizzaItem, 'greasy');
          assert.equal(greasyRes.status, 'unknown');
        }
      },
    },
    {
      q: 'food-stained foil',
      check: (r) => {
        assert.equal(r.status, 'question');
        if (r.status === 'question') {
          const foilItem = INITIAL_GUIDE_ITEMS.find((i) => i.id === 'food-stained-foil')!;
          const cleanRes = resolveItemResult(foilItem, 'clean');
          assert.equal(cleanRes.status, 'found');
          if (cleanRes.status === 'found') assert.equal(cleanRes.result.bin, 'dry');
          const dirtyRes = resolveItemResult(foilItem, 'dirty');
          assert.equal(dirtyRes.status, 'unknown');
        }
      },
    },
    {
      q: 'milk packet',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'dry');
          assert.match(r.result.prepare.toLowerCase(), /rinse/);
        }
      },
    },
    {
      q: 'paper cup',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'dry');
          assert.match(r.result.prepare.toLowerCase(), /empty/);
        }
      },
    },
    {
      q: 'broken drinking glass',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'dry');
          assert.match(r.result.prepare.toLowerCase(), /wrap/);
          assert.match(r.result.prepare.toLowerCase(), /label/);
        }
      },
    },
    {
      q: 'broken tube light',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'special');
          assert.match(r.result.prepare.toLowerCase(), /wrap/);
        }
      },
    },
    {
      q: 'paint tin',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'special');
      },
    },
    {
      q: 'coconut shell',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') assert.equal(r.result.bin, 'wet');
      },
    },
    {
      q: 'used syringe',
      check: (r) => {
        assert.equal(r.status, 'found');
        if (r.status === 'found') {
          assert.equal(r.result.bin, 'special');
          assert.match((r.result.warning || '').toLowerCase(), /sharps/);
        }
      },
    },
    {
      q: 'blue powder in an unlabelled packet',
      check: (r) => {
        assert.equal(r.status, 'unknown');
        if (r.status === 'unknown') {
          assert.match(r.message.toLowerCase(), /do not open/);
        }
      },
    },
  ];

  for (const tc of cases) {
    const res = searchGuideItems(INITIAL_GUIDE_ITEMS, tc.q);
    tc.check(res);
  }
});

test('Partial match never returns found; broken tube light never becomes ordinary glass', () => {
  const partial = searchGuideItems(INITIAL_GUIDE_ITEMS, 'fluorescent bulb');
  assert.notEqual(partial.status, 'found');
  if (partial.status === 'choose') {
    assert.ok(!partial.matches.some((m) => m.id === 'broken-drinking-glass'));
  }

  const unknown = searchGuideItems(INITIAL_GUIDE_ITEMS, 'leather belt');
  assert.equal(unknown.status, 'unknown');
});

test('Demo path approval flow: unknown item becomes found after adding approved record', () => {
  const before = searchGuideItems(INITIAL_GUIDE_ITEMS, 'leather belt');
  assert.equal(before.status, 'unknown');

  const approved: GuideItem = {
    id: 'leather-belt',
    name: 'Leather belt',
    aliases: ['old belt'],
    question: null,
    verified: true,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Leather, approved by a reviewer.',
        prepare: 'Remove the metal buckle.',
        warning: null,
        source_name: 'Reviewer Approved',
        source_url: 'https://example.org/waste-rules',
      },
    ],
  };
  const after = searchGuideItems([...INITIAL_GUIDE_ITEMS, approved], 'leather belt');
  assert.equal(after.status, 'found');
  if (after.status === 'found') {
    assert.equal(after.result.bin, 'dry');
    assert.equal(after.item.verified, true);
  }
});

test('resolveItemResult without answer returns question again for question items', () => {
  const pizzaItem = INITIAL_GUIDE_ITEMS.find((i) => i.id === 'pizza-box')!;
  const res = resolveItemResult(pizzaItem);
  assert.equal(res.status, 'question');
});

/** Short form of a search reply: its bin if found, otherwise its status. */
function searchBin(query: string): string {
  const res = searchGuideItems(INITIAL_GUIDE_ITEMS, query);
  return res.status === 'found' ? res.result.bin : res.status;
}

test('all 60 items are loaded, and no two share an id or a name', () => {
  assert.equal(INITIAL_GUIDE_ITEMS.length, 60);
  assert.equal(new Set(INITIAL_GUIDE_ITEMS.map((i) => i.id)).size, 60);
  for (const item of INITIAL_GUIDE_ITEMS) {
    assert.equal(findTakenName(INITIAL_GUIDE_ITEMS, item), null, item.id);
  }
});

test('items 21 to 60 give the bin in the research sheet', () => {
  const expected: Record<string, string[]> = {
    dry: [
      'corrugated cardboard box', 'clear glass jar', 'biscuit wrapper', 'foil-lined chips packet', 'juice carton',
      'plastic carry bag', 'plastic food delivery box', 'old cloth rags', 'worn-out footwear', 'broken ceramic cup',
    ],
    wet: [
      'banana peel', 'coffee grounds', 'apple core', 'orange peels', 'crushed eggshells', 'used loose tea leaves',
      'stale bread slices', 'banana leaf plate', 'flower garland', 'fish and meat bones', 'tender coconut',
      'house sweeping dust',
    ],
    sanitary: ['used tampon', 'used bed pad'],
    special: [
      'broken glass thermometer', 'fused light bulb', 'old mobile phone', 'power bank', 'used razor blade',
      'toilet cleaner bottle', 'mosquito repellent refill', 'insect spray can', 'nail polish bottle',
      'empty medicine strip',
    ],
    question: ['garden leaf clippings', 'used tissue paper'],
    unknown: ['thermocol packaging', 'used bandage', 'used cotton', 'used face mask'],
  };
  assert.equal(Object.values(expected).flat().length, 40);
  for (const [bin, names] of Object.entries(expected)) {
    for (const name of names) assert.equal(searchBin(name), bin, name);
  }
});

test('risky items are never given an ordinary bin because of their container', () => {
  assert.equal(searchBin('broken thermometer'), 'special');
  assert.equal(searchBin('metal insect spray can'), 'special');
  assert.equal(searchBin('plastic toilet cleaner bottle'), 'special');
  const unclear = [
    'plastic medicine bottle', 'glass medicine bottle', 'plastic pesticide bottle', 'plastic acid bottle',
    'broken glass bulb', 'fan blade',
  ];
  for (const query of unclear) assert.equal(searchBin(query), 'choose', query);
});

test('the unsettled answers of the new questions give no bin', () => {
  const cases = [
    ['garden-leaf-clippings', 'small', 'found'],
    ['garden-leaf-clippings', 'large', 'unknown'],
    ['used-tissue-paper', 'no', 'found'],
    ['used-tissue-paper', 'yes', 'unknown'],
  ];
  for (const [id, answer, status] of cases) {
    const item = INITIAL_GUIDE_ITEMS.find((i) => i.id === id)!;
    assert.equal(resolveItemResult(item, answer).status, status, `${id} ${answer}`);
  }
});

test('only items a teammate checked are verified, and each has a bin and a source', () => {
  const unverified = INITIAL_GUIDE_ITEMS.filter((i) => !i.verified).map((i) => i.id);
  assert.deepEqual(unverified, [
    'pizza-box', 'food-stained-foil', 'paper-cup', 'blue-powder-unlabelled', 'thermocol-packaging',
    'used-tissue-paper', 'used-razor-blade', 'used-bandage', 'used-cotton', 'used-face-mask',
  ]);
  for (const item of INITIAL_GUIDE_ITEMS.filter((i) => i.verified)) {
    assert.ok(item.outcomes[0].bin, item.id);
    for (const outcome of item.outcomes) assert.match(outcome.source_url, /^https:\/\//, item.id);
  }
});

test('every bin with a source links to a government document, and only paper cup has none', () => {
  const official = /^https:\/\/(www\.mpcb\.gov\.in|chennaicorporation\.gov\.in|nirdpr\.org\.in)\/.+\.pdf#page=\d+$/;
  for (const item of INITIAL_GUIDE_ITEMS) {
    for (const outcome of item.outcomes.filter((o) => o.bin)) {
      if (item.id === 'paper-cup') assert.equal(outcome.source_url, '');
      else assert.match(outcome.source_url, official, item.id);
    }
  }
});
