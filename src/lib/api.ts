import { Hold, HoldStatus, SearchParams } from '../data';
import { RoomAvail } from './matching';
import { supabase } from './supabase';

export type Profile = {
  id: string;
  email: string;
  role: 'student' | 'owner';
  full_name: string | null;
  roll_no: string | null;
  sleeps: number;
  study: 'Quiet' | 'Social';
  smoking: 'No' | 'Yes';
  notify_hold_expiry: boolean;
  notify_new_beds: boolean;
  notify_group_invites: boolean;
};

export type Notif = { id: number; kind: string; title: string; body: string; created_at: string };

export type OwnerRequest = {
  id: string;
  status: HoldStatus;
  beds: number;
  price: number;
  group: string[];
  hostel: string;
  room: string;
  expiresAt: number | null;
  visit?: string;
  who: string;
};

// Turn database error codes (raised by our SQL functions) into text students can act on.
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  const map: Record<string, string> = {
    beds_unavailable: 'Another student booked one of those beds a moment ago.',
    too_many_holds: 'You already have the maximum number of active holds.',
    not_active: 'This hold is no longer active.',
    not_found: 'We could not find that.',
    invalid_count: 'That number of beds is not valid.',
    students_only: 'Only student accounts can request beds.',
  };
  for (const k of Object.keys(map)) if (msg.includes(k)) return map[k];
  if (/Only FAST/i.test(msg)) return 'Use your FAST email ending in @nu.edu.pk.';
  if (/network|fetch/i.test(msg)) return 'No connection. Check your internet and try again.';
  return msg;
}

const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

/* ---------- auth ---------- */
export async function sendOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw new Error(error.message);
}

export async function verifyOtp(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(error.message);
}

export const signOut = () => supabase.auth.signOut();

/* ---------- profile ---------- */
export async function fetchProfile(id: string): Promise<Profile> {
  return must(await supabase.from('profiles').select('*').eq('id', id).single()) as Profile;
}

export async function updateProfile(id: string, patch: Partial<Omit<Profile, 'id' | 'email' | 'role' | 'roll_no'>> & { push_token?: string | null }) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

/* ---------- rooms & matching input ---------- */
export async function fetchRooms(): Promise<RoomAvail[]> {
  return must(await supabase.from('room_availability').select('*')) as RoomAvail[];
}

/* ---------- student holds ---------- */
type HoldRow = {
  id: string;
  room_id: string;
  status: HoldStatus;
  bed_count: number;
  group_names: string[];
  price_per_bed: number;
  expires_at: string | null;
  visit_label: string | null;
  created_at: string;
  rooms: { number: string; hostels: { name: string } };
};

const HOLD_SELECT = 'id, room_id, status, bed_count, group_names, price_per_bed, expires_at, visit_label, created_at, rooms(number, hostels(name))';

const mapHold = (r: HoldRow): Hold => ({
  id: r.id,
  roomId: r.room_id,
  hostel: r.rooms.hostels.name,
  room: `Rm ${r.rooms.number}`,
  beds: r.bed_count,
  price: r.price_per_bed,
  status: r.status,
  expiresAt: r.expires_at ? Date.parse(r.expires_at) : null,
  group: r.group_names,
  visit: r.visit_label ?? undefined,
  createdAt: Date.parse(r.created_at),
});

export async function fetchMyHolds(userId: string): Promise<Hold[]> {
  const rows = must(
    await supabase.from('holds').select(HOLD_SELECT).eq('student_id', userId).order('created_at', { ascending: false }),
  ) as unknown as HoldRow[];
  return rows.map(mapHold);
}

export async function requestBeds(roomId: string, count: number, group: string[]): Promise<string> {
  const { data, error } = await supabase.rpc('request_beds', { p_room: roomId, p_count: count, p_group: group });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function releaseHold(id: string) {
  const { error } = await supabase.rpc('release_hold', { p_hold: id });
  if (error) throw new Error(error.message);
}

export async function bookVisit(id: string, label: string) {
  const { error } = await supabase.rpc('book_visit', { p_hold: id, p_label: label });
  if (error) throw new Error(error.message);
}

export async function confirmMoveIn(id: string) {
  const { error } = await supabase.rpc('confirm_move_in', { p_hold: id });
  if (error) throw new Error(error.message);
}

/* ---------- notifications & alerts ---------- */
export async function fetchNotifications(userId: string): Promise<Notif[]> {
  return must(
    await supabase.from('notifications').select('id, kind, title, body, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
  ) as Notif[];
}

export async function createAlert(userId: string, p: SearchParams) {
  const { error } = await supabase.from('alerts').insert({
    student_id: userId,
    max_budget: p.budget,
    max_walk: p.distance,
    facilities: p.facilities,
  });
  if (error) throw new Error(error.message);
}

/* ---------- owner ---------- */
export async function fetchOwnerRequests(): Promise<OwnerRequest[]> {
  const rows = must(
    await supabase
      .from('holds')
      .select(`${HOLD_SELECT}, profiles(full_name, roll_no, email)`)
      .in('status', ['requested', 'accepted'])
      .order('created_at', { ascending: false }),
  ) as unknown as (HoldRow & { profiles: { full_name: string | null; roll_no: string | null; email: string } })[];
  return rows.map((r) => {
    const h = mapHold(r);
    const p = r.profiles;
    return {
      id: h.id,
      status: h.status,
      beds: h.beds,
      price: h.price,
      group: h.group,
      hostel: h.hostel,
      room: h.room,
      expiresAt: h.expiresAt,
      visit: h.visit,
      who: [p?.full_name, p?.roll_no].filter(Boolean).join(' · ') || p?.email || 'Student',
    };
  });
}

export async function respondToRequest(id: string, accept: boolean) {
  const { error } = await supabase.rpc('respond_to_request', { p_hold: id, p_accept: accept });
  if (error) throw new Error(error.message);
}

export async function fetchOwnerRooms(email: string): Promise<RoomAvail[]> {
  const hostels = must(await supabase.from('hostels').select('id').ilike('owner_email', email)) as { id: string }[];
  if (!hostels.length) return [];
  const rooms = must(
    await supabase.from('room_availability').select('*').in('hostel_id', hostels.map((h) => h.id)).order('number'),
  ) as RoomAvail[];
  return rooms;
}

export async function ownerSetFree(roomId: string, free: number) {
  const { error } = await supabase.rpc('owner_set_free', { p_room: roomId, p_free: free });
  if (error) throw new Error(error.message);
}
