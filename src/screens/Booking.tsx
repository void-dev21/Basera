import React, { useEffect, useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ErrorAlert, Icon, SuccessTick } from '../components/Icon';
import { Badge, Button, Card, Footer, Header, Screen, Txt } from '../components/ui';
import { VISIT_DAYS, VISIT_TIMES, rent, sleepLabel, timeLeft, visitDate } from '../data';
import { bookVisit, confirmMoveIn, fetchHoldOwnerPhone, friendlyError, releaseHold, reportListing, requestBeds } from '../lib/api';
import { RootParams, goHome } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';
import { searchCache } from './Search';

export function RoomDetail({ navigation, route }: NativeStackScreenProps<RootParams, 'RoomDetail'>) {
  const { profile, groupNames, refresh, holds, favourites, toggleFavourite, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const opt = searchCache.options.find((o) => o.id === route.params.optionId);
  const rooms = opt
    ? (opt.parts.map((p) => searchCache.rooms.find((r) => r.room_id === p.roomId)).filter(Boolean) as NonNullable<(typeof searchCache.rooms)[number]>[])
    : [];
  const primary = rooms[0];
  const acceptedHold = primary
    ? holds.find((h) => h.roomId === primary.room_id && (h.status === 'accepted' || h.status === 'moved_in'))
    : undefined;

  useEffect(() => {
    let live = true;
    if (!acceptedHold) {
      setPhone(null);
      return;
    }
    fetchHoldOwnerPhone(acceptedHold.id)
      .then((p) => live && setPhone(p))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [acceptedHold?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!opt) {
    return (
      <Screen>
        <Header title="Room" onBack={navigation.goBack} />
        <View style={{ padding: PAD }}>
          <Txt variant="body">These results are out of date. Go back and search again.</Txt>
        </View>
      </Screen>
    );
  }

  const beds = opt.parts.reduce((s, p) => s + p.beds, 0);
  const group = [profile?.full_name ?? 'Me', ...groupNames].slice(0, beds);
  const saved = primary ? favourites.includes(primary.hostel_id) : false;
  const residents = rooms.reduce((s, r) => s + (r.residents ?? 0), 0);
  const social = rooms.reduce((s, r) => s + (r.social_count ?? 0), 0);
  const smokers = rooms.reduce((s, r) => s + (r.smoking_count ?? 0), 0);
  const sleepVals = rooms.filter((r) => r.avg_sleeps != null);
  const avgSleep = sleepVals.length ? sleepVals.reduce((s, r) => s + (r.avg_sleeps ?? 0), 0) / sleepVals.length : null;

  const request = async () => {
    setBusy(true);
    const made: string[] = [];
    try {
      for (const p of opt.parts) made.push(await requestBeds(p.roomId, p.beds, group));
      await refresh();
      navigation.replace('Booking', { holdId: made[0] });
    } catch (e) {
      // A split request is all-or-nothing: undo whatever was already reserved.
      await Promise.all(made.map((id) => releaseHold(id).catch(() => undefined)));
      await refresh();
      navigation.navigate('RequestFailed', { message: `${friendlyError(e)}\nNothing was held.` });
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async () => {
    if (!profile || !primary) return;
    if (reason.trim().length < 3) return toast('Tell us what is wrong (a few words)', 'error');
    try {
      await reportListing(profile.id, primary.hostel_id, primary.room_id, reason);
      setReporting(false);
      setReason('');
      toast('Report sent to the Basera team');
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <Screen>
      <Header
        title={opt.where}
        onBack={navigation.goBack}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from saved' : 'Save hostel'}
            onPress={() => primary && toggleFavourite(primary.hostel_id)}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="heart" color={saved ? colors.teal : colors.secondary} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Badge tone="teal" label={`${beds} bed${beds === 1 ? '' : 's'} free`} />
          {opt.parts.length > 1 && (
            <Txt variant="caption" color={colors.secondary}>
              {`${opt.parts.length} rooms together`}
            </Txt>
          )}
        </View>
        <Txt variant="action">{`${rent(opt.price)} · ${opt.walk} min walk`}</Txt>
        <View style={{ height: 208, borderRadius: radius.card, backgroundColor: colors.divider, overflow: 'hidden' }}>
          {primary?.photos?.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {primary.photos.map((u) => (
                <Image key={u} source={{ uri: u }} style={{ width: 300, height: 208 }} resizeMode="cover" />
              ))}
            </ScrollView>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="image" size={64} color={colors.secondary} />
            </View>
          )}
          {(primary?.photos?.length ?? 0) > 1 && (
            <View style={{ position: 'absolute', right: 12, bottom: 12, borderRadius: radius.pill, backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Txt variant="caption" color={colors.white}>{`${primary!.photos!.length} photos · swipe`}</Txt>
            </View>
          )}
        </View>
        {primary?.rating_count ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'center' }}>
            <Icon name="star" size={16} color={colors.teal} />
            <Txt variant="label">{`${Number(primary.rating_avg ?? 0).toFixed(1)} (${primary.rating_count} review${primary.rating_count === 1 ? '' : 's'})`}</Txt>
          </View>
        ) : null}
        {primary?.hostel_address ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(primary.hostel_address ?? '')}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'center' }}
          >
            <Icon name="info" size={16} color={colors.secondary} />
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>{`${primary.hostel_address} · Open in Maps`}</Txt>
          </Pressable>
        ) : null}
        <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>
          {residents > 0
            ? `Roommate fit: ${Math.round(opt.fit * 100)}% · ${residents} resident${residents === 1 ? '' : 's'}`
            : 'No residents yet, so roommates cannot be scored'}
        </Txt>
        {residents > 0 && (
          <Txt variant="caption" color={colors.secondary} style={{ textAlign: 'center' }}>
            {`${social} of ${residents} social · ${smokers} of ${residents} smoke · ${sleepLabel(avgSleep)} sleepers\nFit compares your sleep, study and smoking answers with current residents.`}
          </Txt>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Array.from({ length: beds }).map((_, i) => (
            <View
              key={i}
              accessibilityLabel={`Bed ${i + 1} free`}
              style={{ width: '23%', flexGrow: 1, height: 88, borderRadius: radius.card, borderWidth: 1, borderColor: colors.bedBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Icon name="check" />
              <Txt variant="label" color={colors.teal}>Free</Txt>
            </View>
          ))}
        </View>
        {opt.parts.length > 1 && (
          <Txt variant="bodySm" color={colors.secondary}>
            {opt.parts.map((p) => `${p.beds} bed${p.beds === 1 ? '' : 's'} in ${p.hostel}, Room ${p.room}`).join(' · ')}
          </Txt>
        )}
        <Txt variant="heading">Facilities</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {opt.facilities.map((f) => (
            <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, width: '31%' }}>
              <Icon name="check" size={16} color={colors.ink} />
              <Txt variant="label">{f}</Txt>
            </View>
          ))}
        </View>
        {acceptedHold ? (
          <Card style={{ gap: 8 }}>
            <Txt variant="heading">Contact the owner</Txt>
            {(primary?.hostel_address ?? primary?.hostel_name) ? (
              <Txt variant="bodySm" color={colors.secondary}>{primary?.hostel_address ?? primary?.hostel_name}</Txt>
            ) : null}
            {phone ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Call" variant="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${phone}`)} />
                <Button label="WhatsApp" variant="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/[^\d]/g, '')}`)} />
              </View>
            ) : (
              <Txt variant="bodySm" color={colors.secondary}>The owner has not added a phone number yet.</Txt>
            )}
          </Card>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => setReporting(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48 }}>
          <Icon name="flag" size={18} color={colors.secondary} />
          <Txt variant="bodySm" color={colors.secondary}>Report this listing</Txt>
        </Pressable>
      </ScrollView>
      <Footer>
        <Txt variant="caption" color={colors.secondary} style={{ textAlign: 'center' }}>{`Vacancy ${opt.confirmed.toLowerCase()}`}</Txt>
        <Button label={busy ? 'Requesting…' : 'Request beds'} disabled={busy} onPress={request} />
      </Footer>
      <Modal transparent visible={reporting} animationType="fade" onRequestClose={() => setReporting(false)}>
        <Pressable onPress={() => setReporting(false)} style={{ flex: 1, backgroundColor: 'rgba(30,42,40,0.4)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Pressable style={{ width: '100%', maxWidth: 342, backgroundColor: colors.white, borderRadius: radius.card, padding: 24, gap: 16 }}>
            <Txt variant="heading">Report this listing</Txt>
            <Txt variant="bodySm" color={colors.secondary}>Tell the Basera team what is wrong: wrong price, unsafe, fake listing…</Txt>
            <TextInput
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder="What is wrong?"
              placeholderTextColor={colors.secondary}
              accessibilityLabel="Report reason"
              style={{ minHeight: 96, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, padding: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.ink, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setReporting(false)} />
              <Button label="Send report" style={{ flex: 1 }} onPress={submitReport} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

// Not in the Figma file: shown while the owner decides (see Booking below).
export function Booking({ navigation, route }: NativeStackScreenProps<RootParams, 'Booking'>) {
  const { holds, now, requestRelease } = useApp();
  const [phone, setPhone] = useState<string | null>(null);
  const hold = holds.find((h) => h.id === route.params.holdId);
  useEffect(() => {
    if (!hold) goHome();
  }, [hold]);
  useEffect(() => {
    let live = true;
    if (!hold || hold.status === 'requested') {
      setPhone(null);
      return;
    }
    fetchHoldOwnerPhone(hold.id)
      .then((p) => live && setPhone(p))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [hold?.id, hold?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!hold) return null;
  const waiting = hold.status === 'requested';
  return (
    <Screen>
      <Header home />
      <View style={{ flex: 1, padding: PAD, justifyContent: 'center', gap: 24 }}>
        <View style={{ alignItems: 'center', gap: 16 }}>
          <SuccessTick />
          <Txt variant="title" style={{ textAlign: 'center' }}>{waiting ? 'Request sent' : 'Beds held!'}</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>
            {waiting ? 'The owner has up to 12 hours to reply. We’ll notify you as soon as they do.' : 'The owner accepted your request'}
          </Txt>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Badge label={hold.expiresAt ? timeLeft(hold.expiresAt, now) : 'Waiting for owner'} />
        </View>
        <Card style={{ gap: 8 }}>
          <Txt variant="action">{`${hold.hostel}, ${hold.room}`}</Txt>
          <Txt variant="action">{`${hold.beds} beds · ${rent(hold.price)} each`}</Txt>
          <Txt variant="bodySm">{`Group: ${hold.group.join(', ')}`}</Txt>
          {!waiting && phone ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Button label="Call owner" variant="secondary" height={44} style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${phone}`)} />
              <Button label="WhatsApp" variant="secondary" height={44} style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/[^\d]/g, '')}`)} />
            </View>
          ) : null}
        </Card>
      </View>
      <Footer>
        {waiting ? (
          <Button
            label="See your holds"
            onPress={() => navigation.reset({ index: 1, routes: [{ name: 'Home' }, { name: 'Holds' }] })}
          />
        ) : (
          <Button label="Book a visit slot" onPress={() => navigation.navigate('VisitSlot', { holdId: hold.id })} />
        )}
        <Button label="Release beds" variant="secondary" onPress={() => requestRelease(hold.id)} />
      </Footer>
    </Screen>
  );
}

export function RequestFailed({ navigation, route }: NativeStackScreenProps<RootParams, 'RequestFailed'>) {
  return (
    <Screen>
      <Header home />
      <View style={{ flex: 1, padding: PAD, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <ErrorAlert />
        <Txt variant="title" style={{ textAlign: 'center' }}>Request failed</Txt>
        <Txt variant="body" style={{ textAlign: 'center' }}>{route.params.message}</Txt>
      </View>
      <Footer>
        <View style={{ backgroundColor: colors.tint, borderRadius: radius.card, padding: 16 }}>
          <Txt variant="bodySm" style={{ textAlign: 'center' }}>No payment is needed to request a bed.</Txt>
        </View>
        <Button label="Try again" onPress={navigation.goBack} />
        <Button label="Change search" variant="secondary" onPress={() => navigation.navigate('SearchForm')} />
      </Footer>
    </Screen>
  );
}

export function VisitSlot({ navigation, route }: NativeStackScreenProps<RootParams, 'VisitSlot'>) {
  const { holds, now, refresh, toast } = useApp();
  const hold = holds.find((h) => h.id === route.params.holdId);
  const [day, setDay] = useState<(typeof VISIT_DAYS)[number] | null>(null);
  const [time, setTime] = useState<(typeof VISIT_TIMES)[number] | null>(null);
  const [busy, setBusy] = useState(false);

  const pill = (label: string, sel: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected: sel }}
      onPress={onPress}
      style={{ flex: 1, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: sel ? colors.teal : colors.divider, backgroundColor: sel ? colors.teal : colors.white, alignItems: 'center', justifyContent: 'center' }}
    >
      <Txt variant="label" color={sel ? colors.white : colors.ink}>{label}</Txt>
    </Pressable>
  );

  const confirm = async () => {
    if (!hold || !day || !time) return;
    setBusy(true);
    try {
      await bookVisit(hold.id, `${visitDate(day)}, ${time}`);
      await refresh();
      toast('Visit booked');
      goHome();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header title="Book a visit slot" onBack={navigation.goBack} />
      <View style={{ flex: 1, padding: PAD, paddingTop: 16, gap: 16 }}>
        {hold && hold.expiresAt && (
          <Txt variant="label">{`${hold.hostel}, ${hold.room.replace('Rm', 'Room')} - Beds held ${timeLeft(hold.expiresAt, now).replace(' left', '')}`}</Txt>
        )}
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>{VISIT_DAYS.map((d) => pill(d, day === d, () => setDay(d)))}</View>
          <View style={{ flexDirection: 'row', gap: 8 }}>{VISIT_TIMES.map((t) => pill(t, time === t, () => setTime(t)))}</View>
        </View>
      </View>
      <Footer>
        <Button label={busy ? 'Booking…' : 'Confirm slot'} disabled={!day || !time || busy} onPress={confirm} />
      </Footer>
    </Screen>
  );
}

const CHECKS = ['Room checked', 'Security checked', 'Hot water works', 'Internet speed ok'];

export function MoveIn({ navigation, route }: NativeStackScreenProps<RootParams, 'MoveIn'>) {
  const { holds, requestRelease, refresh, toast } = useApp();
  const hold = holds.find((h) => h.id === route.params.holdId);
  const [done, setDone] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!hold) return;
    setBusy(true);
    try {
      await confirmMoveIn(hold.id, done, notes);
      await refresh();
      toast('Move-in confirmed');
      goHome();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header title="Confirm move-in" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <Txt variant="body">{`Visit: ${hold?.visit ?? 'Not booked yet'}`}</Txt>
        <View style={{ gap: 4 }}>
          <Txt variant="label">What did you check?</Txt>
          <Txt variant="caption" color={colors.secondary}>Optional. Tick anything you verified at the visit.</Txt>
        </View>
        <View>
          {CHECKS.map((c) => {
            const on = done.includes(c);
            return (
              <Pressable
                key={c}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => setDone((d) => (on ? d.filter((x) => x !== c) : [...d, c]))}
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 }}
              >
                <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.teal, backgroundColor: on ? colors.teal : colors.white, alignItems: 'center', justifyContent: 'center' }}>
                    {on && <Icon name="check" size={16} color={colors.white} />}
                  </View>
                </View>
                <Txt variant="body">{c}</Txt>
              </Pressable>
            );
          })}
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Notes for your group</Txt>
          <View style={{ minHeight: 104, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, padding: 16 }}>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="What should they know before moving in?"
              placeholderTextColor={colors.secondary}
              accessibilityLabel="Notes for your group"
              style={{ fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink, minHeight: 72, textAlignVertical: 'top' }}
            />
          </View>
        </View>
      </ScrollView>
      <Footer>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tint, borderRadius: radius.card, height: 48, paddingHorizontal: 12 }}>
          <Icon name="info" />
          <Txt variant="label">No payment needed now</Txt>
        </View>
        <Button label={busy ? 'Confirming…' : 'Confirm move-in'} disabled={busy || !hold} onPress={confirm} />
        <Button label="Release beds" variant="secondary" onPress={() => hold && requestRelease(hold.id)} />
      </Footer>
    </Screen>
  );
}
