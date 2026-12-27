import type { WasteCategory } from './wasteCatalog.ts';
import { RESEARCHED_ITEMS } from './researchedItems.ts';

export interface GuideOutcome {
  answer: string | null;
  label: string;
  bin: WasteCategory | null;
  reason: string;
  prepare: string;
  warning: string | null;
  source_name: string;
  source_url: string;
}

export interface GuideItem {
  id: string;
  name: string;
  aliases: string[];
  question: string | null;
  outcomes: GuideOutcome[];
  verified: boolean;
}

/**
 * Curated waste segregation guide items reflecting CLAUDE.md Section 8 (the 20 test items)
 * plus items 21 to 60 from researchedItems.ts. Unconfirmed rules keep `verified: false` and `bin: null`
 * when the rule is not settled (never inventing a waste rule).
 */
export const INITIAL_GUIDE_ITEMS: GuideItem[] = [
  {
    id: 'vegetable-peels',
    name: 'Vegetable peels',
    aliases: ['veggie peels', 'vegetable trimmings', 'veg trimmings', 'veg scraps', 'kaai thol', 'sabzi chilka'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Wet waste',
        bin: 'wet',
        reason: 'Vegetable peels are biodegradable food waste that can be composted.',
        prepare: 'Remove rubber bands or stickers and place directly in the green wet waste bin.',
        warning: null,
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'leftover-rice',
    name: 'Leftover rice',
    aliases: ['cooked rice', 'leftover cooked rice', 'old rice', 'sadam', 'chawal'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Wet waste',
        bin: 'wet',
        reason: 'Cooked rice is biodegradable organic food waste suited for composting or biogas.',
        prepare: 'Drain excess water or gravy and keep plastic wrap out of the green bin.',
        warning: null,
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'newspaper',
    name: 'Newspaper',
    aliases: ['daily newspaper', 'daily newspaper stack', 'newsprint', 'seithithal', 'akhbar'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Clean dry newspaper is recyclable paper fibre.',
        prepare: 'Keep it dry and flat, away from food grease or moisture.',
        warning: null,
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'empty-plastic-bottle',
    name: 'Empty plastic bottle',
    aliases: ['plastic bottle', 'plastic pet bottle', 'pet bottle', 'water bottle', 'mineral water bottle'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Empty PET plastic bottles are dry recyclables.',
        prepare: 'Empty remaining liquid, rinse lightly, and crush flat before placing in the blue bin.',
        warning: null,
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'metal-drink-can',
    name: 'Metal drink can',
    aliases: ['aluminum soda can', 'aluminium can', 'aluminum can', 'soda can', 'drink can', 'tin can', 'steel soup tin'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Clean metal beverage cans are recyclable in the dry waste stream.',
        prepare: 'Empty out drink residue and give a quick rinse.',
        warning: null,
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'used-sanitary-pad',
    name: 'Used sanitary pad',
    aliases: ['sanitary pad', 'sanitary napkin', 'used napkin', 'period pad', 'menstrual pad'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Sanitary waste',
        bin: 'sanitary',
        reason: 'Used sanitary pads require isolated handling in the red sanitary waste stream.',
        prepare: 'Wrap securely in newspaper or a marked disposal pouch before putting it in the red bin.',
        warning: 'Never mix wrapped sanitary waste with dry recyclables or wet food waste.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'used-diaper',
    name: 'Used diaper',
    aliases: ['diaper', 'baby diaper', 'adult diaper', 'nappy'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Sanitary waste',
        bin: 'sanitary',
        reason: 'Used diapers are sanitary waste containing absorbent polymers and bio-residue.',
        prepare: 'Wrap tightly in newspaper or a closed pouch before placing in the red sanitary bin.',
        warning: 'Keep separate from wet compost and dry recyclables.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'used-battery',
    name: 'Used battery',
    aliases: ['battery', 'batteries', 'aa battery', 'aaa battery', 'button cell', 'dry cell'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Batteries contain heavy metals and corrosive electrolytes that must not enter regular bins.',
        prepare: 'Keep batteries dry; tape exposed terminals if damaged, and route to the black special bin.',
        warning: 'Do not puncture, crush, or incinerate batteries.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'expired-tablets',
    name: 'Expired tablets',
    aliases: ['expired medicine', 'expired medicines', 'tablets', 'pills', 'old medicine'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Expired pharmaceuticals are hazardous special waste that can contaminate water and soil.',
        prepare: 'Keep tablets sealed inside their original blister strips and place in the black special bin.',
        warning: 'Never flush medicines down sinks or toilets.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'old-phone-charger',
    name: 'Old phone charger',
    aliases: ['phone charger', 'charger', 'usb cable', 'charging cable', 'broken charger', 'e-waste cable'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Chargers and cables are electronic waste (e-waste) belonging in the black special stream.',
        prepare: 'Keep dry and coil the cable before handing it over to the special/e-waste collection.',
        warning: 'Keep e-waste separate from regular plastic or metal recyclables.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'pizza-box',
    name: 'Pizza box',
    aliases: ['pizza carton', 'cardboard pizza box', 'used pizza box'],
    question: 'Is it greasy?',
    verified: false,
    outcomes: [
      {
        answer: 'clean',
        label: 'Clean and dry',
        bin: 'dry',
        reason: 'Clean, oil-free cardboard can be recycled with paper and cardboard.',
        prepare: 'Flatten the clean cardboard lid or box and place it in the blue dry waste bin.',
        warning: null,
        source_name: 'Pending official confirmation',
        source_url: '',
      },
      {
        answer: 'greasy',
        label: 'Greasy or food-stained',
        bin: null,
        reason: 'The local bin rule for heavily greased pizza boxes is not settled yet.',
        prepare: 'Tear off any clean lid for dry waste and confirm with your sanitation team for the greasy base.',
        warning: 'Do not guess and mix greasy cardboard into clean paper bales.',
        source_name: 'Unconfirmed — confirm local rule',
        source_url: '',
      },
    ],
  },
  {
    id: 'food-stained-foil',
    name: 'Food-stained foil',
    aliases: ['aluminum foil', 'aluminium foil', 'silver foil', 'used foil', 'stained foil', 'foil wrapper'],
    question: 'Can it be rinsed clean?',
    verified: false,
    outcomes: [
      {
        answer: 'clean',
        label: 'Yes, rinsed clean',
        bin: 'dry',
        reason: 'Clean, food-free foil can be placed with dry recyclables.',
        prepare: 'Rinse off all food residue, let dry, and scrunch into a loose ball.',
        warning: null,
        source_name: 'Pending official confirmation',
        source_url: '',
      },
      {
        answer: 'dirty',
        label: 'No, still greasy or stuck with food',
        bin: null,
        reason: 'The bin rule for un-rinsable food-stained foil is not settled yet.',
        prepare: 'Scrape off solid food scraps and confirm locally before placing it in a dry bale.',
        warning: 'Food-contaminated foil can spoil recyclable paper loads.',
        source_name: 'Unconfirmed — confirm local rule',
        source_url: '',
      },
    ],
  },
  {
    id: 'milk-packet',
    name: 'Milk packet',
    aliases: ['milk pouch', 'milk cover', 'plastic milk packet'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Empty, rinsed milk packets are dry plastic packaging.',
        prepare: 'Cut open the corner without snipping off tiny loose triangles, rinse thoroughly, and dry before placing in the blue bin.',
        warning: null,
        source_name: 'Pending official confirmation',
        source_url: '',
      },
    ],
  },
  {
    id: 'paper-cup',
    name: 'Paper cup',
    aliases: ['disposable paper cup', 'paper tea cup', 'paper coffee cup'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Empty disposable paper cups go in the dry waste stream (rule pending confirmation for lined cups).',
        prepare: 'Empty out any leftover tea, coffee, or beverage first and keep the cup dry.',
        warning: null,
        source_name: 'Pending official confirmation',
        source_url: '',
      },
    ],
  },
  {
    id: 'broken-drinking-glass',
    name: 'Broken drinking glass',
    aliases: ['broken glass', 'broken tumbler', 'shattered glass', 'glass shards'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Dry waste',
        bin: 'dry',
        reason: 'Broken drinking glass belongs in dry waste when safely wrapped to protect sanitation workers.',
        prepare: 'Wrap firmly in several layers of thick newspaper or a rigid box and label clearly as "Broken Glass".',
        warning: 'Sharp hazard — wrap and label clearly before handing over.',
        source_name: 'Pending official confirmation',
        source_url: '',
      },
    ],
  },
  {
    id: 'broken-tube-light',
    name: 'Broken tube light',
    aliases: ['tube light', 'fluorescent tube', 'broken fluorescent lamp', 'tubelight'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Tube lights contain trace mercury and phosphor coatings and must NEVER go with ordinary dry glass.',
        prepare: 'Wear gloves, carefully wrap pieces in thick newspaper or a cardboard sleeve, label it, and place in the black special bin.',
        warning: 'Mercury & sharps hazard — do not mix with ordinary glass.',
        source_name: 'Pending official confirmation',
        source_url: '',
      },
    ],
  },
  {
    id: 'paint-tin',
    name: 'Paint tin',
    aliases: ['paint can', 'empty paint tin', 'old paint', 'chemical tin', 'thinner can'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Paint tins and chemical containers carry solvent and heavy-metal residue.',
        prepare: 'Seal the lid tightly and keep upright inside the black special waste stream.',
        warning: 'Do not pour leftover paint into drains or open soil.',
        source_name: 'Draft guide rule — pending official source link',
        source_url: '',
      },
    ],
  },
  {
    id: 'coconut-shell',
    name: 'Coconut shell',
    aliases: ['hard coconut shell', 'coconut', 'thengai oodu', 'nariyal khol'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Not settled',
        bin: null,
        reason: 'Whether hard coconut shells go into wet or dry waste is not settled yet in our verified Chennai rules.',
        prepare: 'Keep coconut shells separate from food scraps and ask your local sanitation team until confirmed.',
        warning: 'Hard shells break standard composting blades if mixed without notice.',
        source_name: 'Unconfirmed — confirm local rule',
        source_url: '',
      },
    ],
  },
  {
    id: 'used-syringe',
    name: 'Used syringe',
    aliases: ['syringe', 'needle', 'injection needle', 'used needle', 'sharps'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Special waste',
        bin: 'special',
        reason: 'Used syringes are hazardous sharps requiring safe special-waste collection.',
        prepare: 'Place immediately inside a puncture-proof rigid container, seal and label it "Sharps", and route to the black special waste stream.',
        warning: 'SHARPS WARNING: Never recap bent needles or drop loose syringes in thin plastic bags.',
        source_name: 'Pending official confirmation',
        source_url: '',
      },
    ],
  },
  {
    id: 'blue-powder-unlabelled',
    name: 'Blue powder in an unlabelled packet',
    aliases: ['unknown powder', 'unlabelled packet', 'unlabeled packet', 'blue powder'],
    question: null,
    verified: false,
    outcomes: [
      {
        answer: null,
        label: 'Not sure',
        bin: null,
        reason: 'Unidentified substances cannot be assigned safely to a household bin.',
        prepare: 'Do not open the packet. Keep it intact and ask the sanitation team for safe handling guidance.',
        warning: 'Do not open, inhale, or pour out unknown powders or chemicals.',
        source_name: 'App safety rule',
        source_url: '',
      },
    ],
  },

  // Extra catalog-matching dry/wet items so clicking any catalog item or typing its exact name works smoothly
  ...RESEARCHED_ITEMS,
];
