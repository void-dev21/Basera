import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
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
  gender: 'male' | 'female' | null;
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
    owners_only: 'Only hostel owner accounts can do that.',
    invalid_input: 'Please check the details you entered.',
    cannot_remove_beds: 'Those beds are held or occupied right now, so they cannot be removed.',
    room_has_holds: 'This room has active requests or holds. Answer or wait for them first.',
    blocked: 'This hostel is not accepting requests from you.',
    invalid_code: 'That group code does not exist. Check the code and try again.',
    group_full: 'That group is already full.',
    'duplicate key value': 'You have already done that.',
  };
  for (const k of Object.keys(map)) if (msg.includes(k)) return map[k];
  if (/rate limit|too many requests|after \d+ seconds/i.test(msg)) return 'Too many codes requested. Wait a few minutes, then try again.';
  if (/error sending|sending .*email|smtp/i.test(msg)) return 'The code email could not be sent. Try again, or sign in with your password.';
  if (/Only FAST/i.test(msg)) return 'Use your FAST email ending in @nu.edu.pk.';
  if (msg.includes('request_timeout')) return 'This is taking too long. Check your internet and try again.';
  if (/network|fetch/i.test(msg)) return 'No connection. Check your internet and try again.';
  return msg;
}

const must = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

/* ---------- auth ---------- */
export async function sendOtp(email: string, asOwner = false) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, data: asOwner ? { account_type: 'owner' } : undefined },
  });
  if (error) throw new Error(error.message);
}

export async function verifyOtp(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(error.message);
}

// Email + password sign-in (used while emailed codes are switched off, see src/config.ts).
// Signs in; if the account does not exist yet, creates it. Needs "Confirm email" OFF in Supabase.
export async function passwordAuth(email: string, password: string, asOwner = false) {
  const signIn = await supabase.auth.signInWithPassword({ email, password });
  if (!signIn.error) return;
  if (!/invalid login credentials/i.test(signIn.error.message)) throw new Error(signIn.error.message);
  const up = await supabase.auth.signUp({
    email,
    password,
    options: { data: asOwner ? { account_type: 'owner' } : undefined },
  });
  if (up.error) {
    if (/already registered/i.test(up.error.message)) throw new Error('Wrong password for this email.');
    throw new Error(up.error.message);
  }
  if (!up.data.session) {
    // Either email confirmation is still on, or the email already exists with another sign-in method.
    throw new Error('Wrong password for this email. If you signed up with an emailed code before, use that sign-in instead.');
  }
}

export const signOut = () => supabase.auth.signOut();

/* ---------- profile ---------- */
export async function fetchProfile(id: string): Promise<Profile> {
  return must(await supabase.from('profiles').select('*').eq('id', id).single()) as Profile;
}

export async function updateProfile(id: string, patch: Partial<Omit<Profile, 'id' | 'email' | 'role' | 'roll_no'>> & { push_token?: string | null }) {
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', id).select('id');
  if (error) throw new Error(error.message);
  // RLS can make an update succeed while changing zero rows; treat that as a failure.
  if (!data || data.length === 0) throw new Error('Could not save your profile. Try again, or sign out and back in.');
}

/* ---------- rooms & matching input ---------- */
export async function fetchRooms(): Promise<RoomAvail[]> {
  return must(await supabase.from('room_availability').select('*')) as RoomAvail[];
}

// Saved hostels open their own room list, independent of the current search filters.
export async function fetchHostelRooms(hostelId: string): Promise<RoomAvail[]> {
  return must(await supabase.from('room_availability').select('*').eq('hostel_id', hostelId).order('price_per_bed')) as RoomAvail[];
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
  rooms: { number: string; hostel_id: string; hostels: { name: string } };
};

const HOLD_SELECT = 'id, room_id, status, bed_count, group_names, price_per_bed, expires_at, visit_label, created_at, rooms(number, hostel_id, hostels(name))';

const mapHold = (r: HoldRow): Hold => ({
  id: r.id,
  roomId: r.room_id,
  hostelId: r.rooms?.hostel_id ?? '',
  hostel: r.rooms?.hostels?.name ?? 'Hostel',
  room: `Rm ${r.rooms?.number ?? '?'}`,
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

export async function confirmMoveIn(id: string, checks: string[] = [], notes = '') {
  const { error } = await supabase.rpc('confirm_move_in', {
    p_hold: id,
    p_checks: checks,
    p_notes: notes.trim() || null,
  });
  if (error) throw new Error(error.message);
}

// Owner phone is only returned once this student's hold on the room is accepted.
export async function fetchHoldOwnerPhone(holdId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('hold_owner_phone', { p_hold: holdId });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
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

export type BlockedStudent = { hostelId: string; hostel: string; studentId: string; who: string };

// Block the student behind a request: declines their open requests at that hostel and stops new ones.
export async function blockStudent(holdId: string) {
  const { error } = await supabase.rpc('owner_block_student', { p_hold: holdId });
  if (error) throw new Error(error.message);
}

export async function fetchBlocked(): Promise<BlockedStudent[]> {
  const { data, error } = await supabase.rpc('owner_blocked_list');
  if (error) throw new Error(error.message);
  return ((data ?? []) as { hostel_id: string; hostel_name: string; student_id: string; who: string }[]).map((r) => ({
    hostelId: r.hostel_id,
    hostel: r.hostel_name,
    studentId: r.student_id,
    who: r.who,
  }));
}

export async function unblockStudent(hostelId: string, studentId: string) {
  const { error } = await supabase.rpc('owner_unblock_student', { p_hostel: hostelId, p_student: studentId });
  if (error) throw new Error(error.message);
}

export type Hostel = {
  id: string;
  name: string;
  walk_minutes: number;
  phone: string | null;
  address: string | null;
  gender: 'boys' | 'girls' | 'mixed';
  verified: boolean;
};

// Owners can have several hostels; owner_email is stored lowercase by the database.
export async function fetchMyHostels(email: string): Promise<Hostel[]> {
  const { data, error } = await supabase
    .from('hostels')
    .select('id, name, walk_minutes, phone, address, gender, verified')
    .eq('owner_email', email.toLowerCase())
    .order('name');
  if (error) throw new Error(error.message);
  return (data as Hostel[] | null) ?? [];
}

export async function fetchOwnerRooms(hostelId: string): Promise<RoomAvail[]> {
  return must(
    await supabase.from('room_availability').select('*').eq('hostel_id', hostelId).order('number'),
  ) as RoomAvail[];
}

export async function saveHostel(v: {
  name: string;
  walk: number;
  phone: string;
  address: string;
  gender: 'boys' | 'girls' | 'mixed';
  hostelId?: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc('owner_save_hostel', {
    p_name: v.name,
    p_walk: v.walk,
    p_phone: v.phone,
    p_address: v.address,
    p_gender: v.gender,
    p_hostel: v.hostelId ?? null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function saveRoom(v: {
  hostelId: string;
  roomId: string | null;
  number: string;
  floor: number;
  price: number;
  facilities: string[];
  beds: number;
  photos: string[];
}): Promise<string> {
  const { data, error } = await supabase.rpc('owner_save_room', {
    p_hostel: v.hostelId,
    p_room: v.roomId,
    p_number: v.number,
    p_floor: v.floor,
    p_price: v.price,
    p_facilities: v.facilities,
    p_beds: v.beds,
    p_photos: v.photos,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// Upload a local image picked on the phone to the public room-photos bucket.
export async function uploadRoomPhoto(hostelId: string, roomId: string | null, uri: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const path = `${hostelId}/${roomId ?? 'new'}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('room-photos').upload(path, decode(base64), {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from('room-photos').getPublicUrl(path).data.publicUrl;
}

export async function removeRoom(roomId: string) {
  const { error } = await supabase.rpc('owner_remove_room', { p_room: roomId });
  if (error) throw new Error(error.message);
}

export async function ownerSetFree(roomId: string, free: number) {
  const { error } = await supabase.rpc('owner_set_free', { p_room: roomId, p_free: free });
  if (error) throw new Error(error.message);
}

/* ---------- favourites ---------- */
export async function fetchFavourites(userId: string): Promise<string[]> {
  const rows = must(await supabase.from('favourites').select('hostel_id').eq('student_id', userId)) as { hostel_id: string }[];
  return rows.map((r) => r.hostel_id);
}

export async function fetchHostelNames(ids: string[]): Promise<{ id: string; name: string }[]> {
  if (!ids.length) return [];
  return must(await supabase.from('hostels').select('id, name').in('id', ids)) as { id: string; name: string }[];
}

export async function setFavourite(userId: string, hostelId: string, on: boolean) {
  const q = on
    ? supabase.from('favourites').insert({ student_id: userId, hostel_id: hostelId })
    : supabase.from('favourites').delete().eq('student_id', userId).eq('hostel_id', hostelId);
  const { error } = await q;
  if (error && !/duplicate key/i.test(error.message)) throw new Error(error.message);
}

/* ---------- reviews & reports ---------- */
// One review per hostel (unique in the database), so the UI can hide the button once done.
export async function fetchMyReviewedHostels(studentId: string): Promise<string[]> {
  const rows = must(await supabase.from('reviews').select('hostel_id').eq('student_id', studentId)) as { hostel_id: string }[];
  return rows.map((r) => r.hostel_id);
}

export async function submitReview(studentId: string, hostelId: string, stars: number, comment: string) {
  const { error } = await supabase.from('reviews').insert({
    student_id: studentId,
    hostel_id: hostelId,
    stars,
    comment: comment.trim() || null,
  });
  if (error) throw new Error(error.message);
}

export async function reportListing(reporterId: string, hostelId: string, roomId: string | null, reason: string) {
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    hostel_id: hostelId,
    room_id: roomId,
    reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
}

/* ---------- groups (join by code) ---------- */
export type GroupMember = { student_id: string; name: string; is_you: boolean };

export async function createGroup(size: number): Promise<{ id: string; code: string }> {
  const rows = must(await supabase.rpc('create_group', { p_size: size })) as { id: string; code: string }[];
  const row = rows[0];
  if (!row) throw new Error('Could not create the group');
  return row;
}

export async function joinGroup(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_group', { p_code: code.trim() });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  return must(await supabase.rpc('group_members_of', { p_group: groupId })) as GroupMember[];
}
