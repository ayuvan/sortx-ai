import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_GUIDE_ITEMS, type GuideItem } from '../data/guideItems';
import { resolveItemResult, searchGuideItems } from './wasteSearch';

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
        assert.equal(r.status, 'unknown');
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

  const unknown = searchGuideItems(INITIAL_GUIDE_ITEMS, 'thermocol plate');
  assert.equal(unknown.status, 'unknown');
});

test('Demo path approval flow: unknown item becomes found after adding approved record', () => {
  const before = searchGuideItems(INITIAL_GUIDE_ITEMS, 'thermocol plate');
  assert.equal(before.status, 'unknown');

  const approved: GuideItem = {
    id: 'thermocol-plate',
    name: 'Thermocol plate',
    aliases: ['styrofoam plate'],
    question: null,
    verified: true,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Clean expanded polystyrene approved by reviewer.',
        prepare: 'Wipe dry before disposal.',
        warning: null,
        source_name: 'Reviewer Approved',
        source_url: 'https://example.org/waste-rules',
      },
    ],
  };
  const after = searchGuideItems([...INITIAL_GUIDE_ITEMS, approved], 'thermocol plate');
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
