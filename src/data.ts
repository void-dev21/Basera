// Shared constants, types and formatting helpers. (Hostel data now comes from Supabase.)

export type Facility = 'Hot water' | 'Internet' | 'Security' | 'Mess' | 'AC';
export const ALL_FACILITIES: Facility[] = ['Hot water', 'Internet', 'Security', 'Mess', 'AC'];

export type Gender = 'any' | 'boys' | 'girls';

export type SearchParams = {
  mode: 'group' | 'solo';
  groupSize: number;
  budget: number; // Rs per bed
  distance: number; // minutes walk
  facilities: Facility[];
  gender: Gender; // hostel type to show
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
  gender: 'any',
  priorities: { price: 0.5, distance: 0.3, facilities: 0.4 },
};

export const formatRs = (n: number) => 'Rs ' + n.toLocaleString('en-US');
// Rent is always monthly in this product; never show a bare Rs figure to a student.
export const rent = (n: number) => `${formatRs(n)}/month`;
export const sleepLabel = (v: number | null | undefined) => (v == null ? 'mixed' : v < 0.35 ? 'early' : v > 0.65 ? 'late' : 'mixed');

export type HoldStatus = 'requested' | 'accepted' | 'declined' | 'expired' | 'released' | 'moved_in';

export type Hold = {
  id: string;
  roomId: string;
  hostelId: string;
  hostel: string;
  room: string;
  beds: number;
  price: number;
  status: HoldStatus;
  expiresAt: number | null;
  group: string[];
  visit?: string;
  createdAt: number;
};

const H = 3600 * 1000;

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
