// Run: node --experimental-strip-types scripts/test-matching.mjs
import assert from 'node:assert/strict';
import { findOptions } from '../src/lib/matching.ts';

const now = Date.parse('2026-11-28T12:00:00Z');
const two = '2026-11-26T12:00:00Z';
const room = (o) => ({
  hostel_id: 'h1', hostel_name: 'Al-Noor', walk_minutes: 8, floor: 1, price_per_bed: 10500,
  facilities: ['Hot water', 'Internet', 'Security'], vacancy_confirmed_at: two, free_beds: 4, total_beds: 4, ...o,
});
const rooms = [
  room({ room_id: 'r12', number: '12' }),
  room({ room_id: 'r21', number: '21', floor: 2, free_beds: 2, total_beds: 2, price_per_bed: 11200, walk_minutes: 10, facilities: ['Hot water', 'Internet', 'Security', 'Mess'] }),
  room({ room_id: 'r22', number: '22', floor: 2, free_beds: 2, total_beds: 2, price_per_bed: 11200, walk_minutes: 10, facilities: ['Hot water', 'Internet', 'Security', 'Mess'] }),
  room({ room_id: 'c4', hostel_id: 'h2', hostel_name: 'City', number: '4', free_beds: 2, total_beds: 2, price_per_bed: 9800, walk_minutes: 14 }),
];
const base = {
  mode: 'group', groupSize: 4, budget: 12000, distance: 15,
  facilities: ['Hot water', 'Internet', 'Security'],
  priorities: { price: 0.5, distance: 0.3, facilities: 0.4 },
};

// 1. Group of 4: best is the single 4-bed room, all beds assigned.
let o = findOptions(rooms, base, now);
assert.equal(o[0].best, true);
assert.equal(o[0].parts.length, 1);
assert.equal(o[0].parts[0].beds, 4);
assert.equal(o[0].confirmed, 'Confirmed 2 days ago');
assert.ok(o.length <= 3);
for (const x of o) assert.equal(x.parts.reduce((s, p) => s + p.beds, 0), 4, 'beds assigned must equal group size');

// 2. Split options only combine rooms with enough free beds.
const full = rooms.filter((r) => r.room_id !== 'r12');
o = findOptions(full, base, now);
assert.ok(o.length > 0);
assert.ok(o.every((x) => x.parts.length === 2));
assert.ok(o.some((x) => x.title === 'Two rooms, same floor'));

// 3. Budget too low -> nothing.
assert.equal(findOptions(rooms, { ...base, budget: 9000 }, now).length, 0);

// 4. Missing must-have facility filters rooms out (Mess only in 21/22).
o = findOptions(rooms, { ...base, facilities: [...base.facilities, 'Mess'], groupSize: 2 }, now);
assert.ok(o.every((x) => x.parts.every((p) => ['r21', 'r22'].includes(p.roomId))));

// 5. Solo needs just one bed.
o = findOptions(rooms, { ...base, mode: 'solo', groupSize: 1 }, now);
assert.ok(o.length > 0 && o.every((x) => x.parts.length === 1 && x.parts[0].beds === 1));

// 6. Distance filter.
assert.ok(findOptions(rooms, { ...base, distance: 9 }, now).every((x) => x.walk <= 9));

console.log('matching: all tests passed');
