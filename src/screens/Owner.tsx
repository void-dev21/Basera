import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, Header, Screen, Txt, ownerTabs } from '../components/ui';
import { timeLeft } from '../data';
import { OwnerRequest, fetchOwnerRequests, fetchOwnerRooms, friendlyError, ownerSetFree, respondToRequest } from '../lib/api';
import { RoomAvail } from '../lib/matching';
import { RootParams } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, radius } from '../theme';
import { navigateTab, useRefreshing } from './Home';

// Owner mode: a hostel owner answers bed requests and keeps vacancy up to date.
// (Not in the Figma prototype, which only covers the student side.)

export function OwnerRequests({ navigation }: NativeStackScreenProps<RootParams, 'OwnerRequests'>) {
  const { now, toast, notifications } = useApp();
  const [items, setItems] = useState<OwnerRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await fetchOwnerRequests());
    } catch (e) {
      toast(friendlyError(e));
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
      toast(friendlyError(e));
      await load();
    } finally {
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
            {r.group.length > 1 && <Txt variant="bodySm" color={colors.secondary}>{`Group: ${r.group.join(', ')}`}</Txt>}
            <Txt variant="caption" color={colors.secondary}>{`Reply within ${timeLeft(r.expiresAt!, now).replace(' left', '')} or the beds are released`}</Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Button label="Accept" style={{ flex: 1 }} disabled={busy === r.id} onPress={() => answer(r.id, true)} />
              <Button label="Decline" variant="secondary" style={{ flex: 1 }} disabled={busy === r.id} onPress={() => answer(r.id, false)} />
            </View>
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
          </Card>
        ))}
      </ScrollView>
      <BottomNav active="OwnerRequests" items={ownerTabs} onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function OwnerRooms({ navigation }: NativeStackScreenProps<RootParams, 'OwnerRooms'>) {
  const { profile, toast } = useApp();
  const [rooms, setRooms] = useState<RoomAvail[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      setRooms(await fetchOwnerRooms(profile.email));
    } catch (e) {
      toast(friendlyError(e));
      setRooms((v) => v ?? []);
    }
  }, [profile, toast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const setFree = async (r: RoomAvail, free: number) => {
    setBusy(r.room_id);
    try {
      await ownerSetFree(r.room_id, free);
      await load();
    } catch (e) {
      toast(friendlyError(e));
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
      <Header title="Your rooms" home={false} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} refreshControl={useRefreshing()}>
        <Txt variant="bodySm" color={colors.secondary}>Keep free beds accurate. Students only see rooms with free beds, and a confirmed date builds trust.</Txt>
        {rooms && rooms.length === 0 && <EmptyNote text="No rooms are linked to your email yet. Ask the Basera admin to add your hostel." />}
        {(rooms ?? []).map((r) => {
          const heldOrBusy = r.total_beds - r.free_beds; // includes held + occupied
          return (
            <Card key={r.room_id} style={{ gap: 8 }}>
              <Txt variant="action">{`${r.hostel_name}, Room ${r.number}`}</Txt>
              <Txt variant="bodySm" color={colors.secondary}>{`Floor ${r.floor} · Rs ${r.price_per_bed.toLocaleString('en-US')} per bed`}</Txt>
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
              <Button label="Confirm vacancy is up to date" variant="secondary" height={48} disabled={busy === r.room_id} onPress={() => setFree(r, r.free_beds)} />
            </Card>
          );
        })}
      </ScrollView>
      <BottomNav active="OwnerRooms" items={ownerTabs} onNavigate={(k) => navigateTab(navigation as never, k)} />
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
