// Mock data + matching logic. Replace with a real API later.

export type Facility = 'Hot water' | 'Internet' | 'Security' | 'Mess' | 'AC';
export const ALL_FACILITIES: Facility[] = ['Hot water', 'Internet', 'Security', 'Mess', 'AC'];

export type SearchParams = {
  mode: 'group' | 'solo';
  groupSize: number;
  budget: number; // Rs per bed
  distance: number; // minutes walk
  facilities: Facility[];
  priorities: { price: number; distance: number; facilities: number }; // 0..1
};

export const BUDGET_MAX = 30000;
export const DISTANCE_MAX = 45;

export const defaultSearch: SearchParams = {
  mode: 'group',
  groupSize: 4,
  budget: 12000,
  distance: 15,
  facilities: ['Hot water', 'Internet', 'Security'],
  priorities: { price: 0.5, distance: 0.3, facilities: 0.4 },
};

export type Option = {
  id: string;
  title: string;
  price: number;
  walk: number;
  freeBeds: string;
  confirmed: string;
  footer: string;
  best?: boolean;
  facilities: Facility[];
  hostel: string;
  room: string;
};

type Base = Omit<Option, 'title' | 'footer' | 'freeBeds'>;

const bases: Base[] = [
  {
    id: 'opt1',
    price: 10500,
    walk: 8,
    confirmed: 'Confirmed 2 days ago',
    best: true,
    facilities: ['Hot water', 'Internet', 'Security'],
    hostel: 'Al-Noor Hostel',
    room: 'Room 12',
  },
  {
    id: 'opt2',
    price: 11200,
    walk: 10,
    confirmed: 'Confirmed 2 days ago',
    facilities: ['Hot water', 'Internet', 'Security', 'Mess'],
    hostel: 'Al-Noor Hostel',
    room: 'Room 21',
  },
  {
    id: 'opt3',
    price: 9800,
    walk: 14,
    confirmed: 'Confirmed 2 days ago',
    facilities: ['Hot water', 'Internet', 'Security', 'AC'],
    hostel: 'City Boys Hostel',
    room: 'Rooms 4 & 5',
  },
];

function present(b: Base, p: SearchParams): Option {
  const n = p.groupSize;
  const solo = p.mode === 'solo' || n === 1;
  const free = `Free beds: ${solo ? 1 : n}/${solo ? 1 : n}`;
  if (b.id === 'opt1') {
    const pct = Math.max(0, Math.floor((1 - b.price / p.budget) * 100));
    return {
      ...b,
      title: solo ? 'Bed in a shared room' : `One ${n}-bed room`,
      freeBeds: free,
      footer: solo ? `${pct}% under budget` : `${pct}% under budget, all together`,
    };
  }
  if (b.id === 'opt2') {
    return {
      ...b,
      title: solo ? 'Bed in a 2-bed room' : 'Two rooms, same floor',
      freeBeds: free,
      footer: solo
        ? 'Matches your lifestyle'
        : n % 2 === 0
          ? `All ${n} on floor 2, ${n / 2} beds each`
          : `All ${n} on floor 2`,
    };
  }
  return {
    ...b,
    title: solo ? 'Bed in a 3-bed room' : 'Two + two, nearby',
    freeBeds: free,
    footer: solo ? 'Cheapest option' : 'Cheapest, but split',
  };
}

export function findOptions(p: SearchParams): Option[] {
  return bases
    .filter(
      (b) =>
        b.price <= p.budget &&
        b.walk <= p.distance &&
        p.facilities.every((f) => b.facilities.includes(f)),
    )
    .map((b) => present(b, p));
}

export function getOption(id: string, p: SearchParams): Option {
  const b = bases.find((x) => x.id === id) ?? bases[0];
  return present(b, p);
}

export const formatRs = (n: number) => 'Rs ' + n.toLocaleString('en-US');

export type Hold = {
  id: string;
  hostel: string;
  room: string;
  beds: number;
  price: number;
  expiresAt: number;
  group: string[];
  visit?: string;
};

const H = 3600 * 1000;

export const seedHolds = (): Hold[] => [
  {
    id: 'h1',
    hostel: 'Al-Noor Hostel',
    room: 'Rm 12',
    beds: 4,
    price: 10500,
    expiresAt: Date.now() + 47 * H + 12 * 60000,
    group: ['Hamza', 'Ali', 'Usman', 'Bilal'],
  },
  {
    id: 'h0',
    hostel: 'Old Hostel',
    room: 'Rm 3',
    beds: 2,
    price: 9000,
    expiresAt: Date.now() - 48 * H,
    group: ['Hamza'],
  },
];

export function timeLeft(expiresAt: number, now: number) {
  const ms = Math.max(0, expiresAt - now);
  const h = Math.floor(ms / H);
  const m = Math.floor((ms % H) / 60000);
  return `${h}h ${m}m left`;
}

export function expiredAgo(expiresAt: number, now: number) {
  const days = Math.max(0, Math.floor((now - expiresAt) / (24 * H)));
  if (days === 0) return 'Expired today';
  return `Expired ${days} day${days === 1 ? '' : 's'} ago`;
}

export const FRIENDS = ['Ali', 'Usman', 'Bilal'];
export const VISIT_DAYS = ['Fri', 'Sat', 'Sun'] as const;
export const VISIT_TIMES = ['2:00 PM', '4:00 PM', '6:00 PM'] as const;

// Next calendar date (today included) falling on the given weekday, e.g. "Sat 28 Nov".
export function visitDate(day: (typeof VISIT_DAYS)[number], from = new Date()) {
  const target = { Fri: 5, Sat: 6, Sun: 0 }[day];
  const d = new Date(from);
  d.setDate(d.getDate() + ((target - d.getDay() + 7) % 7));
  const month = d.toLocaleString('en-GB', { month: 'short' });
  return `${day} ${d.getDate()} ${month}`;
}
