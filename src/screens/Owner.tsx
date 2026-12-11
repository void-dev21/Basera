import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, Chip, Header, Screen, Txt, ownerTabs } from '../components/ui';
import { ALL_FACILITIES, rent, timeLeft } from '../data';
import { BlockedStudent, Hostel, OwnerRequest, blockStudent, fetchBlocked, fetchMyHostels, fetchOwnerRequests, fetchOwnerRooms, friendlyError, ownerSetFree, removeRoom, respondToRequest, saveHostel, saveRoom, unblockStudent, uploadRoomPhoto } from '../lib/api';
import { RoomAvail } from '../lib/matching';
import { RootParams } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';
import { navigateTab, useRefreshing } from './Home';

// Owner mode: a hostel owner answers bed requests and keeps vacancy up to date.
// (Not in the Figma prototype, which only covers the student side.)

export function OwnerRequests({ navigation }: NativeStackScreenProps<RootParams, 'OwnerRequests'>) {
  const { now, toast, notifications, ownerPending } = useApp();
  const [items, setItems] = useState<OwnerRequest[] | null>(null);
  const [blocked, setBlocked] = useState<BlockedStudent[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await fetchOwnerRequests());
      setBlocked(await fetchBlocked());
    } catch (e) {
      toast(friendlyError(e), 'error');
      setItems((v) => v ?? []);
    }
  }, [toast]);

  // Reload on focus and whenever a new notification arrives (the realtime channel adds one per request).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, notifications.length]),
  );

  const answer = async (id: string, accept: boolean) => {
    setBusy(id);
    try {
      await respondToRequest(id, accept);
      toast(accept ? 'Request accepted – beds held for 48h' : 'Request declined');
      await load();
    } catch (e) {
      toast(friendlyError(e), 'error');
      await load();
    } finally {
      setBusy(null);
    }
  };

  const decline = (r: OwnerRequest) =>
    Alert.alert('Decline this request?', `${r.who} will be told the beds are not available.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Decline', style: 'destructive', onPress: () => answer(r.id, false) },
    ]);

  const block = (r: OwnerRequest) =>
    Alert.alert(
      'Block this student?',
      `${r.who} will not be able to request beds at ${r.hostel} any more, and their open requests there are declined. You can unblock them at the bottom of this screen.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            setBusy(r.id);
            try {
              await blockStudent(r.id);
              toast('Student blocked');
            } catch (e) {
              toast(friendlyError(e), 'error');
            } finally {
              await load();
              setBusy(null);
            }
          },
        },
      ],
    );

  const unblock = async (b: BlockedStudent) => {
    setBusy(b.studentId);
    try {
      await unblockStudent(b.hostelId, b.studentId);
      toast('Student unblocked');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      await load();
      setBusy(null);
    }
  };

  const pending = (items ?? []).filter((i) => i.status === 'requested' && (i.expiresAt ?? Infinity) > now);
  const accepted = (items ?? []).filter((i) => i.status === 'accepted' && (i.expiresAt ?? Infinity) > now);

  return (
    <Screen>
      <Header title="Bed requests" home={false} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} refreshControl={useRefreshing()}>
        <Txt variant="heading">Waiting for you</Txt>
        {items && pending.length === 0 && <EmptyNote text="No new requests" />}
        {pending.map((r) => (
          <Card key={r.id} style={{ gap: 8 }}>
            <Txt variant="action">{`${r.beds} bed${r.beds === 1 ? '' : 's'} · ${r.hostel}, ${r.room}`}</Txt>
            <Txt variant="bodySm">{r.who}</Txt>
            <Txt variant="bodySm" color={colors.secondary}>{`${rent(r.price)} per bed`}</Txt>
            {r.group.length > 1 && <Txt variant="bodySm" color={colors.secondary}>{`Group: ${r.group.join(', ')}`}</Txt>}
            <Txt variant="caption" color={colors.secondary}>{`Reply within ${timeLeft(r.expiresAt!, now).replace(' left', '')} or the beds are released`}</Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Button label="Accept" style={{ flex: 1 }} disabled={busy === r.id} onPress={() => answer(r.id, true)} />
              <Button label="Decline" variant="secondary" style={{ flex: 1 }} disabled={busy === r.id} onPress={() => decline(r)} />
            </View>
            <Button label="Block this student" variant="text" height={44} disabled={busy === r.id} onPress={() => block(r)} />
          </Card>
        ))}

        <Txt variant="heading">Held for students</Txt>
        {items && accepted.length === 0 && <EmptyNote text="No beds on hold" />}
        {accepted.map((r) => (
          <Card key={r.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="action" style={{ flex: 1 }}>{`${r.beds} beds · ${r.hostel}, ${r.room}`}</Txt>
              <Badge label={timeLeft(r.expiresAt!, now)} />
            </View>
            <Txt variant="bodySm">{r.who}</Txt>
            <Txt variant="caption" color={colors.secondary}>{r.visit ? `Visit: ${r.visit}` : 'No visit booked yet'}</Txt>
            <Button label="Block this student" variant="text" height={44} disabled={busy === r.id} onPress={() => block(r)} />
          </Card>
        ))}

        {blocked.length > 0 && (
          <>
            <Txt variant="heading">Blocked students</Txt>
            {blocked.map((b) => (
              <Card key={`${b.hostelId}-${b.studentId}`} style={{ gap: 8 }}>
                <Txt variant="action">{b.who}</Txt>
                <Txt variant="caption" color={colors.secondary}>{`Blocked at ${b.hostel}`}</Txt>
                <Button label="Unblock" variant="secondary" height={48} disabled={busy === b.studentId} onPress={() => unblock(b)} />
              </Card>
            ))}
          </>
        )}
      </ScrollView>
      <BottomNav active="OwnerRequests" items={ownerTabs} badges={{ OwnerRequests: ownerPending }} onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function OwnerRooms({ navigation }: NativeStackScreenProps<RootParams, 'OwnerRooms'>) {
  const { profile, toast, ownerPending } = useApp();
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomAvail[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const hostel = hostels.find((h) => h.id === pickedId) ?? hostels[0] ?? null;

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      const hs = await fetchMyHostels(profile.email);
      setHostels(hs);
      setPickedId((id) => (hs.some((h) => h.id === id) ? id : hs[0]?.id ?? null));
    } catch (e) {
      toast(friendlyError(e), 'error');
      setHostels([]);
    } finally {
      setLoaded(true);
    }
  }, [profile, toast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Rooms belong to the selected hostel, so load them again when the owner switches.
  useEffect(() => {
    let live = true;
    if (!hostel) {
      setRooms([]);
      return;
    }
    fetchOwnerRooms(hostel.id)
      .then((r) => live && setRooms(r))
      .catch((e) => {
        if (!live) return;
        toast(friendlyError(e), 'error');
        setRooms([]);
      });
    return () => {
      live = false;
    };
  }, [hostel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setFree = async (r: RoomAvail, free: number) => {
    setBusy(r.room_id);
    try {
      await ownerSetFree(r.room_id, free);
      setRooms(await fetchOwnerRooms(r.hostel_id));
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const step = (icon: 'plus' | 'minus', onPress: () => void, disabled: boolean, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ width: 48, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}
    >
      <Icon name={icon} />
    </Pressable>
  );

  return (
    <Screen>
      <Header title="Your hostels" home={false} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} refreshControl={useRefreshing()}>
        {loaded && hostels.length === 0 && (
          <Card style={{ gap: 8 }}>
            <Txt variant="heading">Set up your hostel</Txt>
            <Txt variant="bodySm" color={colors.secondary}>Add your hostel's name and walking distance from campus, then list your rooms and beds.</Txt>
            <Button label="Set up hostel" onPress={() => navigation.navigate('OwnerHostel')} />
          </Card>
        )}

        {hostels.length > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {hostels.map((h) => (
              <Chip
                key={h.id}
                label={h.name}
                selected={h.id === hostel?.id}
                onPress={() => {
                  setPickedId(h.id);
                  setRooms(null);
                }}
              />
            ))}
          </View>
        )}

        {hostel && (
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Txt variant="heading" style={{ flex: 1 }}>{hostel.name}</Txt>
              <Badge label={hostel.verified ? 'Live' : 'Pending approval'} tone={hostel.verified ? 'teal' : 'neutral'} />
            </View>
            <Txt variant="bodySm" color={colors.secondary}>{`${hostel.walk_minutes} min walk from campus`}</Txt>
            {!hostel.verified && (
              <Txt variant="caption" color={colors.secondary}>
                Students cannot see your hostel until the Basera team approves it. You can add rooms in the meantime.
              </Txt>
            )}
            <Button label="Edit hostel details" variant="secondary" height={48} onPress={() => navigation.navigate('OwnerHostel', { hostelId: hostel.id })} />
            <Button label="Add another hostel" variant="secondary" height={48} onPress={() => navigation.navigate('OwnerHostel')} />
          </Card>
        )}

        {hostel && (
          <>
            <Button label="Add a room" onPress={() => navigation.navigate('OwnerRoomEdit', { hostelId: hostel.id })} />
            {rooms && rooms.length === 0 && <EmptyNote text="No rooms yet. Add your first room above." />}
          </>
        )}

        {(rooms ?? []).map((r) => {
          const heldOrBusy = r.total_beds - r.free_beds; // includes held + occupied
          return (
            <Card key={r.room_id} style={{ gap: 8 }}>
              <Txt variant="action">{`Room ${r.number}`}</Txt>
              <Txt variant="bodySm" color={colors.secondary}>{`Floor ${r.floor} · ${rent(r.price_per_bed)} per bed`}</Txt>
              {r.rating_count ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="star" size={14} color={colors.teal} />
                  <Txt variant="caption" color={colors.secondary}>{`${Number(r.rating_avg ?? 0).toFixed(1)} from ${r.rating_count} review${r.rating_count === 1 ? '' : 's'}`}</Txt>
                </View>
              ) : (
                <Txt variant="caption" color={colors.secondary}>No reviews yet</Txt>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{`${r.free_beds} of ${r.total_beds} beds free`}</Txt>
                  <Txt variant="caption" color={colors.secondary}>
                    {r.vacancy_confirmed_at ? `Confirmed ${new Date(r.vacancy_confirmed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Not confirmed yet'}
                  </Txt>
                </View>
                {step('minus', () => setFree(r, r.free_beds - 1), busy === r.room_id || r.free_beds === 0, 'Fewer free beds')}
                {step('plus', () => setFree(r, r.free_beds + 1), busy === r.room_id || heldOrBusy === 0, 'More free beds')}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Confirm vacancy" variant="secondary" height={48} style={{ flex: 1 }} disabled={busy === r.room_id} onPress={() => setFree(r, r.free_beds)} />
                <Button label="Edit room" variant="secondary" height={48} style={{ flex: 1 }} onPress={() => hostel && navigation.navigate('OwnerRoomEdit', { room: r, hostelId: hostel.id })} />
              </View>
            </Card>
          );
        })}
      </ScrollView>
      <BottomNav active="OwnerRooms" items={ownerTabs} badges={{ OwnerRequests: ownerPending }} onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

function Field({ label, value, onChange, placeholder, keyboardType, multiline }: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'phone-pad';
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Txt variant="label">{label}</Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.secondary}
        keyboardType={keyboardType ?? 'default'}
        multiline={multiline}
        accessibilityLabel={label}
        style={{
          minHeight: 52,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: colors.divider,
          backgroundColor: colors.white,
          paddingHorizontal: 16,
          paddingVertical: 12,
          fontFamily: fonts.regular,
          fontSize: 16,
          color: colors.ink,
        }}
      />
    </View>
  );
}

const digits = (t: string) => t.replace(/[^0-9]/g, '');

export function OwnerHostel({ navigation, route }: NativeStackScreenProps<RootParams, 'OwnerHostel'>) {
  const { profile, toast } = useApp();
  const hostelId = route.params?.hostelId ?? null;
  const [name, setName] = useState('');
  const [walk, setWalk] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gender, setGender] = useState<'boys' | 'girls' | 'mixed'>('mixed');
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        try {
          const hostels = profile ? await fetchMyHostels(profile.email) : [];
          const h = hostelId ? hostels.find((x) => x.id === hostelId) : null;
          if (hostelId && !h) {
            toast('That hostel is not yours', 'error');
            navigation.goBack();
            return;
          }
          if (alive && h) {
            setName(h.name);
            setWalk(String(h.walk_minutes));
            setPhone(h.phone ?? '');
            setAddress(h.address ?? '');
            setGender(h.gender ?? 'mixed');
          }
        } catch (e) {
          toast(friendlyError(e), 'error');
        } finally {
          if (alive) setReady(true);
        }
      })();
      return () => {
        alive = false;
      };
    }, [profile, toast, hostelId]),
  );

  const save = async () => {
    const w = parseInt(walk, 10);
    if (name.trim().length < 2) return toast('Enter your hostel name', 'error');
    if (!w || w < 1 || w > 120) return toast('Enter the walking time in minutes (1–120)', 'error');
    setSaving(true);
    try {
      await saveHostel({ name: name.trim(), walk: w, phone: phone.trim(), address: address.trim(), gender, hostelId });
      toast(hostelId ? 'Hostel saved' : 'Hostel added');
      navigation.goBack();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title={hostelId ? 'Hostel details' : 'Add a hostel'} home={false} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Field label="Hostel name" value={name} onChange={setName} placeholder="Al-Noor Hostel" />
        <Field label="Walk from campus (minutes)" value={walk} onChange={(t) => setWalk(digits(t))} placeholder="5" keyboardType="number-pad" />
        <Field label="Phone (optional)" value={phone} onChange={setPhone} placeholder="03xx xxxxxxx" keyboardType="phone-pad" />
        <Field label="Address (optional)" value={address} onChange={setAddress} placeholder="Street, area" multiline />
        <View style={{ gap: 8 }}>
          <Txt variant="label">Who can stay here?</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                ['boys', 'Boys'],
                ['girls', 'Girls'],
                ['mixed', 'Mixed'],
              ] as const
            ).map(([g, label]) => (
              <Chip key={g} label={label} selected={gender === g} onPress={() => setGender(g)} />
            ))}
          </View>
        </View>
        <Button label={saving ? 'Saving…' : hostelId ? 'Save hostel' : 'Add hostel'} disabled={saving || !ready} onPress={save} />
      </ScrollView>
    </Screen>
  );
}

export function OwnerRoomEdit({ navigation, route }: NativeStackScreenProps<RootParams, 'OwnerRoomEdit'>) {
  const { toast } = useApp();
  const { room, hostelId } = route.params;
  const [number, setNumber] = useState(room?.number ?? '');
  const [floor, setFloor] = useState(room ? String(room.floor) : '');
  const [price, setPrice] = useState(room ? String(room.price_per_bed) : '');
  const [beds, setBeds] = useState(room?.total_beds ?? 2);
  const [facs, setFacs] = useState<string[]>((room?.facilities as string[] | undefined) ?? []);
  const [photos, setPhotos] = useState<string[]>(room?.photos ?? []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const toggle = (f: string) => setFacs((v) => (v.includes(f) ? v.filter((x) => x !== f) : [...v, f]));

  const addPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast('Allow photo access to add pictures', 'error');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    try {
      const url = await uploadRoomPhoto(hostelId, room?.room_id ?? null, res.assets[0].uri);
      setPhotos((p) => [...p, url].slice(0, 6));
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const p = parseInt(price, 10);
    const fl = parseInt(floor || '0', 10);
    if (!number.trim()) return toast('Enter the room number', 'error');
    if (!p || p < 500) return toast('Enter the price per bed (at least Rs 500)', 'error');
    setSaving(true);
    try {
      await saveRoom({ hostelId, roomId: room?.room_id ?? null, number: number.trim(), floor: fl, price: p, facilities: facs, beds, photos });
      toast(room ? 'Room updated' : 'Room added');
      navigation.goBack();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const doRemove = async () => {
    if (!room) return;
    setSaving(true);
    try {
      await removeRoom(room.room_id);
      toast('Room removed');
      navigation.goBack();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    if (!room) return;
    Alert.alert('Remove this room?', `Room ${room.number} will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: doRemove },
    ]);
  };

  return (
    <Screen>
      <Header title={room ? `Edit room ${room.number}` : 'Add a room'} home={false} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Field label="Room number" value={number} onChange={setNumber} placeholder="12" />
        <Field label="Floor (0 = ground)" value={floor} onChange={(t) => setFloor(digits(t))} placeholder="1" keyboardType="number-pad" />
        <Field label="Price per bed (Rs / month)" value={price} onChange={(t) => setPrice(digits(t))} placeholder="9000" keyboardType="number-pad" />
        <View style={{ gap: 4 }}>
          <Txt variant="label">Number of beds</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Fewer beds" disabled={beds <= 1} onPress={() => setBeds((b) => Math.max(1, b - 1))}
              style={{ width: 48, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', opacity: beds <= 1 ? 0.4 : 1 }}>
              <Icon name="minus" />
            </Pressable>
            <Txt variant="heading">{String(beds)}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel="More beds" disabled={beds >= 12} onPress={() => setBeds((b) => Math.min(12, b + 1))}
              style={{ width: 48, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', opacity: beds >= 12 ? 0.4 : 1 }}>
              <Icon name="plus" />
            </Pressable>
          </View>
          {room && <Txt variant="caption" color={colors.secondary}>Only free beds can be removed.</Txt>}
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Facilities</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {ALL_FACILITIES.map((f) => {
              const on = facs.includes(f);
              return (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityLabel={f}
                  accessibilityState={{ selected: on }}
                  onPress={() => toggle(f)}
                  style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.teal : colors.divider, backgroundColor: on ? colors.teal : colors.white, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <Txt variant="label" color={on ? colors.white : colors.ink}>{f}</Txt>
                  {on && <Icon name="check" size={16} color={colors.white} />}
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Photos (up to 6)</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {photos.map((u) => (
              <View key={u} style={{ width: 96, height: 72, borderRadius: radius.card, overflow: 'hidden' }}>
                <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                  onPress={() => setPhotos((p) => p.filter((x) => x !== u))}
                  style={{ position: 'absolute', top: 0, right: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt variant="label">×</Txt>
                  </View>
                </Pressable>
              </View>
            ))}
            {photos.length < 6 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add photo"
                onPress={addPhoto}
                disabled={uploading}
                style={{ width: 96, height: 72, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 }}
              >
                <Icon name="plus" size={18} />
                <Txt variant="caption" color={colors.secondary}>{uploading ? 'Adding…' : 'Add'}</Txt>
              </Pressable>
            )}
          </View>
        </View>
        <Button label={saving ? 'Saving…' : 'Save room'} disabled={saving} onPress={save} />
        {room && <Button label="Remove this room" variant="text" disabled={saving} onPress={remove} />}
      </ScrollView>
    </Screen>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, padding: 16 }}>
      <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}
