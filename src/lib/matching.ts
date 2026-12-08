// Turns live room availability into the ranked "options" shown to a student.
// Pure functions only, so it can be unit-tested without the app (see scripts/test-matching.mjs).
import type { SearchParams } from '../data';

export type RoomAvail = {
  room_id: string;
  hostel_id: string;
  hostel_name: string;
  walk_minutes: number;
  number: string;
  floor: number;
  price_per_bed: number;
  facilities: string[];
  vacancy_confirmed_at: string | null;
  free_beds: number;
  total_beds: number;
  // Added by migration 003 (optional so old rows/tests still work).
  hostel_gender?: 'boys' | 'girls' | 'mixed' | null;
  hostel_address?: string | null;
  photos?: string[];
  residents?: number;
  avg_sleeps?: number | null;
  social_count?: number;
  smoking_count?: number;
  rating_avg?: number | null;
  rating_count?: number;
};

export type LifeProfile = { sleeps: number; study: 'Quiet' | 'Social'; smoking: 'No' | 'Yes' };

export type Part = { roomId: string; hostelId: string; hostel: string; room: string; beds: number; price: number; walk: number };

export type Option = {
  id: string;
  title: string;
  where: string;
  price: number; // average Rs per person
  walk: number; // longest walk
  freeBeds: string;
  confirmed: string;
  footer: string;
  best?: boolean;
  facilities: string[];
  parts: Part[];
  score: number;
  fit: number; // 0..1 roommate lifestyle fit (0.5 when there are no residents)
};

type Kind = 'single' | 'sameFloor' | 'sameHostel' | 'nearby';
type Cand = { kind: Kind; rooms: RoomAvail[]; parts: Part[] };

const part = (r: RoomAvail, beds: number): Part => ({
  roomId: r.room_id,
  hostelId: r.hostel_id,
  hostel: r.hostel_name,
  room: r.number,
  beds,
  price: r.price_per_bed,
  walk: r.walk_minutes,
});

export function lifestyleFit(r: RoomAvail, me?: LifeProfile | null): number {
  const residents = r.residents ?? 0;
  if (!me || residents <= 0) return 0.5;
  let total = 0;
  let n = 0;
  if (r.avg_sleeps != null) {
    total += 1 - Math.min(1, Math.abs(me.sleeps - r.avg_sleeps));
    n++;
  }
  const socialShare = (r.social_count ?? 0) / residents;
  total += me.study === 'Social' ? socialShare : 1 - socialShare;
  n++;
  const smokeShare = (r.smoking_count ?? 0) / residents;
  total += me.smoking === 'Yes' ? smokeShare : 1 - smokeShare;
  n++;
  return total / n;
}

function confirmedText(rooms: RoomAvail[], now: number) {
  const times = rooms.map((r) => (r.vacancy_confirmed_at ? Date.parse(r.vacancy_confirmed_at) : NaN));
  if (times.some(Number.isNaN)) return 'Not confirmed recently';
  const oldest = Math.min(...times);
  const days = Math.floor((now - oldest) / 86400000);
  if (days <= 0) return 'Confirmed today';
  return `Confirmed ${days} day${days === 1 ? '' : 's'} ago`;
}

export function findOptions(rooms: RoomAvail[], p: SearchParams, now = Date.now(), me?: LifeProfile | null): Option[] {
  const n = p.mode === 'solo' ? 1 : p.groupSize;
  const ok = rooms.filter(
    (r) =>
      r.free_beds > 0 &&
      r.price_per_bed <= p.budget &&
      r.walk_minutes <= p.distance &&
      p.facilities.every((f) => r.facilities.includes(f)) &&
      (p.gender === 'any' || !r.hostel_gender || r.hostel_gender === 'mixed' || r.hostel_gender === p.gender),
  );

  const cands: Cand[] = [];
  for (const r of ok) if (r.free_beds >= n) cands.push({ kind: 'single', rooms: [r], parts: [part(r, n)] });

  if (n >= 2) {
    for (let i = 0; i < ok.length; i++) {
      for (let j = i + 1; j < ok.length; j++) {
        const a = ok[i];
        const b = ok[j];
        if (a.free_beds >= n || b.free_beds >= n) continue; // a single room already covers it
        if (a.free_beds + b.free_beds < n) continue;
        const [big, small] = a.free_beds >= b.free_beds ? [a, b] : [b, a];
        const bigBeds = Math.min(big.free_beds, n - 1);
        const smallBeds = n - bigBeds;
        if (smallBeds < 1 || smallBeds > small.free_beds) continue;
        const sameHostel = a.hostel_id === b.hostel_id;
        const kind: Kind = sameHostel ? (a.floor === b.floor ? 'sameFloor' : 'sameHostel') : 'nearby';
        if (kind === 'nearby' && Math.abs(a.walk_minutes - b.walk_minutes) > 6) continue;
        cands.push({ kind, rooms: [big, small], parts: [part(big, bigBeds), part(small, smallBeds)] });
      }
    }
  }

  const wSum = Math.max(0.0001, p.priorities.price + p.priorities.distance + p.priorities.facilities);
  const opts: Option[] = cands.map((c) => {
    const price = Math.round(c.parts.reduce((s, x) => s + x.price * x.beds, 0) / n);
    const walk = Math.max(...c.parts.map((x) => x.walk));
    const facs = c.rooms.map((r) => r.facilities);
    const common = facs[0].filter((f) => facs.every((l) => l.includes(f)));
    const ps = 1 - price / p.budget;
    const ds = 1 - walk / p.distance;
    const fs = Math.min(1, Math.max(0, common.length - p.facilities.length) / 3);
    const together = c.kind === 'single' ? 0.15 : c.kind === 'sameFloor' ? 0.08 : c.kind === 'sameHostel' ? 0.04 : 0;
    const fit = c.rooms.reduce((s, r) => s + lifestyleFit(r, me), 0) / c.rooms.length;
    const score =
      (p.priorities.price * ps + p.priorities.distance * ds + p.priorities.facilities * fs) / wSum +
      together + (me ? 0.12 * fit : 0);

    const free = c.rooms.reduce((s, r) => s + r.free_beds, 0);
    const total = c.rooms.reduce((s, r) => s + r.total_beds, 0);
    const where = [...new Set(c.parts.map((x) => x.hostel))].join(' + ') +
      (c.kind === 'single' ? `, Room ${c.parts[0].room}` : `, Rooms ${c.parts.map((x) => x.room).join(' & ')}`);
    const pct = Math.max(0, Math.floor((1 - price / p.budget) * 100));
    const [x, y] = c.parts;

    let title: string;
    let footer: string;
    if (c.kind === 'single') {
      title = n === 1 ? 'A bed in a shared room' : `One ${c.rooms[0].total_beds}-bed room`;
      footer = n === 1 ? `${pct}% under budget` : `${pct}% under budget, all together`;
    } else if (c.kind === 'sameFloor') {
      title = 'Two rooms, same floor';
      footer = `All ${n} on floor ${c.rooms[0].floor}, ${x.beds} + ${y.beds} beds`;
    } else if (c.kind === 'sameHostel') {
      title = 'Two rooms, same hostel';
      footer = `${x.beds} + ${y.beds} beds, different floors`;
    } else {
      title = `${x.beds} + ${y.beds}, nearby hostels`;
      footer = 'Split across hostels';
    }
    return {
      id: c.parts.map((q) => q.roomId).join('+'),
      title,
      where,
      price,
      walk,
      freeBeds: `Free beds: ${free}/${total}`,
      confirmed: confirmedText(c.rooms, now),
      footer,
      facilities: common,
      parts: c.parts,
      score,
      fit,
    };
  });

  opts.sort((a, b) => b.score - a.score);
  const top = opts.slice(0, 3);
  if (top.length) {
    top[0].best = true;
    const cheapest = top.reduce((m, o) => (o.price < m.price ? o : m), top[0]);
    if (cheapest !== top[0] && top.length > 1 && cheapest.parts.length > 1) cheapest.footer += ' · cheapest';
  }
  return top;
}

// One room as an option, for the "closest match" fallback when nothing fits every limit.
// Beds are capped at what the room actually has, so the request can still be booked.
export function roomOption(r: RoomAvail, beds: number, now = Date.now()): Option {
  const take = Math.max(1, Math.min(beds, r.free_beds));
  return {
    id: `closest:${r.room_id}`,
    title: `${r.total_beds}-bed room`,
    where: `${r.hostel_name}, Room ${r.number}`,
    price: r.price_per_bed,
    walk: r.walk_minutes,
    freeBeds: `Free beds: ${r.free_beds}/${r.total_beds}`,
    confirmed: confirmedText([r], now),
    footer: take < beds ? `Only ${take} bed${take === 1 ? '' : 's'} free for your group` : `${r.free_beds} bed${r.free_beds === 1 ? '' : 's'} free`,
    facilities: r.facilities,
    parts: [part(r, take)],
    score: 0,
    fit: lifestyleFit(r),
  };
}
