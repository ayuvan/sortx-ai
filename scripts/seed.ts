// Copies the items in src/data/guideItems.ts into the database. Safe to run again.
// Items added by reviewers are not in that file, so they are never touched.
import 'dotenv/config';
import { connectToSupabase } from '../db.ts';
import { INITIAL_GUIDE_ITEMS } from '../src/data/guideItems.ts';

const db = connectToSupabase();

// Do not undo a correction that a reviewer approved.
const approved = await db.listReports('approved');
const corrected = new Set(approved.filter((r) => r.type === 'wrong').map((r) => r.item_id));
const items = INITIAL_GUIDE_ITEMS.filter((item) => !corrected.has(item.id));

await db.saveItems(items);
console.log(`Saved ${items.length} items.`);
if (corrected.size > 0) {
  console.log(`Kept reviewer corrections for: ${[...corrected].join(', ')}`);
}
