import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, Chip, Footer, Header, Screen, Segmented, Slider, Txt, ownerTabs } from '../components/ui';
import { expiredAgo, sleepLabel, timeLeft } from '../data';
import { friendlyError, signOut, submitReview } from '../lib/api';
import { RootParams } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';
import { navigateTab, useRefreshing } from './Home';

const PAST_LABEL: Record<string, string> = {
  expired: 'Expired hold',
  declined: 'Request declined',
  released: 'Released hold',
  moved_in: 'Moved in',
};

export function Holds({ navigation }: NativeStackScreenProps<RootParams, 'Holds'>) {
  const { holds, now, requestRelease, reviewedHostels } = useApp();
  const live = holds.filter((h) => (h.status === 'requested' || h.status === 'accepted') && (h.expiresAt ?? Infinity) > now);
  const past = holds.filter((h) => !live.includes(h));
  return (
    <Screen>
      <Header title="Your holds" />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} refreshControl={useRefreshing()}>
        {live.map((h) => {
          const waiting = h.status === 'requested';
          return (
            <Card key={h.id} style={{ gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate('Booking', { holdId: h.id })}
                style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="action">{`${h.hostel}, ${h.room}`}</Txt>
                  <Txt variant="bodySm">{`${h.beds} beds${waiting ? ' · waiting for owner' : ''}${h.visit ? ` · Visit ${h.visit}` : ''}`}</Txt>
                </View>
                <Badge label={h.expiresAt ? timeLeft(h.expiresAt, now) : 'Waiting for owner'} />
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {!waiting && (
                  <Button
                    label={h.visit ? 'Move in' : 'Book visit'}
                    style={{ flex: 1 }}
                    onPress={() => navigation.navigate(h.visit ? 'MoveIn' : 'VisitSlot', { holdId: h.id })}
                  />
                )}
                <Button label="Release" variant="secondary" style={{ flex: 1 }} onPress={() => requestRelease(h.id)} />
              </View>
            </Card>
          );
        })}
        {past.map((h) => (
          <View key={h.id} style={{ backgroundColor: colors.divider, borderRadius: radius.card, padding: 16, gap: 8 }}>
            <Txt variant="action" color={colors.secondary}>{`${PAST_LABEL[h.status] ?? 'Hold'} · ${h.hostel}, ${h.room}`}</Txt>
            <Txt variant="bodySm" color={colors.secondary}>
              {h.status === 'expired' && h.expiresAt ? expiredAgo(h.expiresAt, now) : new Date(h.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </Txt>
            {h.status === 'moved_in' &&
              (reviewedHostels.includes(h.hostelId) ? (
                <Txt variant="caption" color={colors.secondary}>Review submitted</Txt>
              ) : (
                <Button label="Leave a review" height={44} onPress={() => navigation.navigate('Review', { holdId: h.id })} />
              ))}
          </View>
        ))}
        {holds.length === 0 && (
          <Card style={{ gap: 8 }}>
            <Txt variant="action">No holds yet</Txt>
            <Txt variant="bodySm" color={colors.secondary}>Request beds from a hostel and they show here until you move in.</Txt>
            <Button label="Search for a bed" onPress={() => navigation.navigate('SearchForm')} />
          </Card>
        )}
      </ScrollView>
      <BottomNav active="Holds" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function Profile({ navigation }: NativeStackScreenProps<RootParams, 'Profile'>) {
  const { profile, saveProfile, toast } = useApp();
  const [sleep, setSleep] = useState(profile?.sleeps ?? 0.35);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const save = (patch: Parameters<typeof saveProfile>[0]) => {
    setSaveState('saving');
    saveProfile(patch)
      .then(() => setSaveState('saved'))
      .catch(() => {
        setSaveState('idle');
        toast('Could not save. Check your connection.', 'error');
      });
  };
  const onSleep = (v: number) => {
    setSleep(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save({ sleeps: v }), 600);
  };

  const row = (label: string, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 16, borderBottomWidth: 1, borderBottomColor: colors.divider }}
    >
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <Icon name="chevron" />
    </Pressable>
  );

  return (
    <Screen>
      <Header title="Profile" />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="user" size={32} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="action">{profile?.full_name ?? 'Your name'}</Txt>
            <Txt variant="bodySm">{profile?.roll_no ?? profile?.email}</Txt>
          </View>
          <Button label="Edit" variant="secondary" height={48} width={64} onPress={() => navigation.navigate('Welcome', { editing: true })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <Txt variant="heading">My lifestyle</Txt>
          {saveState !== 'idle' && (
            <Txt variant="caption" color={colors.secondary}>{saveState === 'saving' ? 'Saving…' : 'Saved'}</Txt>
          )}
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Sleeps</Txt>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="caption" color={colors.secondary}>early</Txt>
            <Txt variant="caption" color={colors.secondary}>late</Txt>
          </View>
          <Slider label="Sleep time" value={sleep} valueText={`Sleeps ${sleepLabel(sleep)}`} onChange={onSleep} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Txt variant="label" style={{ flex: 1 }}>Study</Txt>
          <Segmented options={['Quiet', 'Social']} value={profile?.study ?? 'Quiet'} onChange={(v) => save({ study: v as 'Quiet' | 'Social' })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Txt variant="label" style={{ flex: 1 }}>Smoking</Txt>
          <Segmented options={['No', 'Yes']} value={profile?.smoking ?? 'No'} onChange={(v) => save({ smoking: v as 'No' | 'Yes' })} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Gender (used for roommate matching)</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['male', 'female'] as const).map((g) => (
              <Chip key={g} label={g === 'male' ? 'Male' : 'Female'} selected={profile?.gender === g} onPress={() => save({ gender: g })} />
            ))}
          </View>
        </View>
        <View>
          {row('Hold history', () => navigation.navigate('Holds'))}
          {row('Settings', () => navigation.navigate('Settings'))}
        </View>
      </ScrollView>
      <BottomNav active="Profile" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function Settings({ navigation }: NativeStackScreenProps<RootParams, 'Settings'>) {
  const { profile, saveProfile, toast, ownerPending } = useApp();
  const isOwner = profile?.role === 'owner';

  const toggleRow = (label: string, key: 'notify_hold_expiry' | 'notify_new_beds' | 'notify_group_invites') => (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 16 }}>
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <Switch
        accessibilityLabel={label}
        value={profile?.[key] ?? true}
        onValueChange={(v) => saveProfile({ [key]: v } as never).catch(() => toast('Could not save. Check your connection.', 'error'))}
        trackColor={{ false: colors.divider, true: colors.teal }}
        thumbColor={colors.white}
      />
    </View>
  );
  return (
    <Screen>
      <Header title="Settings" onBack={isOwner ? undefined : navigation.goBack} home={!isOwner} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <Txt variant="bodySm" color={colors.secondary}>{profile?.email}</Txt>
        <View>
          {toggleRow(isOwner ? 'New request alerts' : 'Hold-expiry reminders', 'notify_hold_expiry')}
          {!isOwner && toggleRow('New-bed alerts', 'notify_new_beds')}
          {!isOwner && toggleRow('Group invites', 'notify_group_invites')}
        </View>
      </ScrollView>
      <Footer>
        <Button label="Log out" variant="secondary" onPress={() => signOut()} />
      </Footer>
      {isOwner && <BottomNav active="Settings" items={ownerTabs} badges={{ OwnerRequests: ownerPending }} onNavigate={(k) => navigateTab(navigation as never, k)} />}
    </Screen>
  );
}

export function Review({ navigation, route }: NativeStackScreenProps<RootParams, 'Review'>) {
  const { holds, profile, toast, refresh } = useApp();
  const hold = holds.find((h) => h.id === route.params.holdId);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!hold || !profile || stars < 1) return;
    setBusy(true);
    try {
      await submitReview(profile.id, hold.hostelId, stars, comment);
      await refresh();
      toast('Thanks for your review');
      navigation.goBack();
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Header title="Rate this hostel" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Txt variant="body">{hold ? `${hold.hostel}, ${hold.room}` : 'Your stay'}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}
              accessibilityState={{ selected: n <= stars }}
              onPress={() => setStars(n)}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="star" size={32} color={n <= stars ? colors.teal : colors.divider} />
            </Pressable>
          ))}
        </View>
        <View style={{ minHeight: 120, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, padding: 16 }}>
          <TextInput
            value={comment}
            onChangeText={setComment}
            multiline
            placeholder="What should other students know?"
            placeholderTextColor={colors.secondary}
            accessibilityLabel="Review comment"
            style={{ fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink, minHeight: 88, textAlignVertical: 'top' }}
          />
        </View>
      </ScrollView>
      <Footer>
        <Button label={busy ? 'Sending…' : 'Submit review'} disabled={busy || stars < 1 || !hold} onPress={submit} />
      </Footer>
    </Screen>
  );
}
