import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { EmptyArt, Icon } from '../components/Icon';
import { Badge, Button, Card, Chip, Footer, Header, Screen, Skeleton, Slider, Txt } from '../components/ui';
import { ALL_FACILITIES, BUDGET_MAX, DISTANCE_MAX, Facility, formatRs } from '../data';
import { createAlert, fetchRooms, friendlyError } from '../lib/api';
import { Option, RoomAvail, findOptions } from '../lib/matching';
import { RootParams } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';

const round = (v: number, step: number) => Math.round(v / step) * step;

// Search results are shared between Loading -> Options/Empty -> RoomDetail.
export const searchCache: { rooms: RoomAvail[]; options: Option[] } = { rooms: [], options: [] };

export function SearchForm({ navigation }: NativeStackScreenProps<RootParams, 'SearchForm'>) {
  const { search, setSearch } = useApp();
  const group = search.mode === 'group';
  const budget = Math.max(500, round(search.budget, 500));
  const setPri = (k: keyof typeof search.priorities, v: number) => setSearch({ priorities: { ...search.priorities, [k]: v } });
  const toggle = (f: Facility) =>
    setSearch({ facilities: search.facilities.includes(f) ? search.facilities.filter((x) => x !== f) : [...search.facilities, f] });

  const stepBtn = (icon: 'plus' | 'minus', onPress: () => void, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 48, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={icon} />
    </Pressable>
  );

  return (
    <Screen>
      <Header title={group ? 'Search as a group' : 'Search solo'} onBack={navigation.canGoBack() ? navigation.goBack : undefined} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        {group && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Txt variant="action" style={{ flex: 1 }}>Group size</Txt>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {stepBtn('minus', () => setSearch({ groupSize: Math.max(2, search.groupSize - 1) }), 'Decrease group size')}
              <View style={{ width: 48, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
                <Txt variant="heading">{search.groupSize}</Txt>
              </View>
              {stepBtn('plus', () => setSearch({ groupSize: Math.min(6, search.groupSize + 1) }), 'Increase group size')}
            </View>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Txt variant="label">{`Budget per bed: ${formatRs(budget)}`}</Txt>
          <Slider label="Budget per bed" value={search.budget / BUDGET_MAX} onChange={(v) => setSearch({ budget: Math.max(500, round(v * BUDGET_MAX, 500)) })} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">{`Max distance: ${search.distance} min walk`}</Txt>
          <Slider label="Max distance" value={search.distance / DISTANCE_MAX} onChange={(v) => setSearch({ distance: Math.max(1, Math.round(v * DISTANCE_MAX)) })} />
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="action">Must-have facilities</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {ALL_FACILITIES.slice(0, 2).map((f) => (
              <Chip key={f} label={f} selected={search.facilities.includes(f)} onPress={() => toggle(f)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {ALL_FACILITIES.slice(2).map((f) => (
              <Chip key={f} label={f} selected={search.facilities.includes(f)} onPress={() => toggle(f)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="action">How much does each matter?</Txt>
          {(
            [
              ['price', 'Price'],
              ['distance', 'Distance'],
              ['facilities', 'Facilities'],
            ] as const
          ).map(([k, label]) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Txt variant="label" style={{ width: 80 }}>{label}</Txt>
              <View style={{ flex: 1 }}>
                <Slider label={`${label} importance`} value={search.priorities[k]} onChange={(v) => setPri(k, v)} />
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <Footer>
        <Button label="Show options" onPress={() => navigation.navigate(group ? 'InviteFriends' : 'Loading')} />
      </Footer>
    </Screen>
  );
}

export function InviteFriends({ navigation }: NativeStackScreenProps<RootParams, 'InviteFriends'>) {
  const { groupNames, setGroupNames, search, profile, toast } = useApp();
  const [draft, setDraft] = useState('');
  const others = search.groupSize - 1;
  const code = useRef(String(1000 + Math.floor(Math.random() * 9000))).current;

  const add = () => {
    const n = draft.trim();
    if (!n) return;
    if (groupNames.length >= others) {
      toast(`Your group is ${search.groupSize} people, so ${others} friends fit`);
      return;
    }
    setGroupNames([...groupNames, n]);
    setDraft('');
  };

  return (
    <Screen>
      <Header title="Invite your group" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Txt variant="body">Optional – you can do this later</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="user" />
          </View>
          <Txt variant="action" style={{ flex: 1 }}>{`${profile?.full_name ?? 'You'} (you)`}</Txt>
        </View>
        {groupNames.map((n) => (
          <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="user" />
            </View>
            <Txt variant="action" style={{ flex: 1 }}>{n}</Txt>
            <Button label="Remove" variant="secondary" height={48} width={88} onPress={() => setGroupNames(groupNames.filter((x) => x !== n))} />
          </View>
        ))}
        {groupNames.length < others && (
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={add}
              placeholder="Friend's name"
              placeholderTextColor={colors.secondary}
              maxLength={40}
              accessibilityLabel="Friend's name"
              style={{ flex: 1, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.ink }}
            />
            <Button label="Add" variant="secondary" height={48} width={88} onPress={add} />
          </View>
        )}
        <View style={{ gap: 16, marginTop: 8 }}>
          <Txt variant="bodySm">Or share a message with your group</Txt>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <View style={{ flex: 1, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, justifyContent: 'center', paddingHorizontal: 16 }}>
              <Txt variant="bodySm">{`Basera group ${code}`}</Txt>
            </View>
            <Button
              label="Copy"
              variant="secondary"
              height={48}
              width={88}
              onPress={async () => {
                await Clipboard.setStringAsync(`Join my Basera group ${code}: we are looking for ${search.groupSize} beds together.`);
                toast('Copied');
              }}
            />
          </View>
        </View>
      </ScrollView>
      <Footer>
        <Button label="Continue with friends" onPress={() => navigation.navigate('Loading')} />
        <Button label="Skip for now" variant="text" onPress={() => navigation.navigate('Loading')} />
      </Footer>
    </Screen>
  );
}

export function Loading({ navigation }: NativeStackScreenProps<RootParams, 'Loading'>) {
  const { search } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const who = search.mode === 'solo' ? 'you' : `${search.groupSize} people`;

  useEffect(() => {
    let live = true;
    setError(null);
    (async () => {
      try {
        const [rooms] = await Promise.all([fetchRooms(), new Promise((r) => setTimeout(r, 600))]);
        if (!live) return;
        searchCache.rooms = rooms;
        searchCache.options = findOptions(rooms, search);
        navigation.replace(searchCache.options.length ? 'Options' : 'Empty');
      } catch (e) {
        if (live) setError(friendlyError(e));
      }
    })();
    return () => {
      live = false;
    };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen>
      <Header title={`Finding options for ${who}…`} onBack={navigation.goBack} />
      {error ? (
        <View style={{ flex: 1, padding: PAD, gap: 16 }}>
          <Txt variant="body">{error}</Txt>
          <Button label="Try again" onPress={() => setAttempt((a) => a + 1)} />
        </View>
      ) : (
        <>
          <View style={{ flex: 1, padding: PAD, paddingTop: 16 }}>
            <Skeleton />
          </View>
          <View style={{ paddingHorizontal: PAD, paddingBottom: PAD }}>
            <Txt variant="bodySm" color={colors.secondary}>Checking free beds with owners</Txt>
          </View>
        </>
      )}
    </Screen>
  );
}

export function Options({ navigation }: NativeStackScreenProps<RootParams, 'Options'>) {
  const { search } = useApp();
  const opts = searchCache.options;
  const who = search.mode === 'solo' ? 'you' : `${search.groupSize} people`;
  return (
    <Screen>
      <Header
        title={`${opts.length} option${opts.length === 1 ? '' : 's'} for ${who}`}
        onBack={navigation.goBack}
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Filter" onPress={() => navigation.navigate('SearchForm')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="filter" />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        {opts.map((o) => (
          <Card
            key={o.id}
            borderColor={o.best ? colors.teal : colors.divider}
            onPress={() => navigation.navigate('RoomDetail', { optionId: o.id })}
            style={{ gap: 4, minHeight: o.best ? 192 : 168 }}
          >
            {o.best && <Badge label="Best match" />}
            <Txt variant="action">{o.title}</Txt>
            <Txt variant="bodySm" color={colors.secondary}>{o.where}</Txt>
            <Txt variant="label">{`Rs ${o.price.toLocaleString('en-US')}/person · ${o.walk} min walk`}</Txt>
            <Txt variant="caption" color={colors.secondary}>{`${o.freeBeds} · ${o.confirmed}`}</Txt>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="captionMedium" color={colors.teal} style={{ flexShrink: 1 }}>{o.footer}</Txt>
              <Txt variant="label" color={colors.teal}>Open ›</Txt>
            </View>
          </Card>
        ))}
      </ScrollView>
      <Footer>
        <Button label="No match? See what to relax" variant="text" onPress={() => navigation.navigate('Empty')} />
      </Footer>
    </Screen>
  );
}

export function Empty({ navigation }: NativeStackScreenProps<RootParams, 'Empty'>) {
  const { search, setSearch, profile, toast } = useApp();
  const raised = { ...search, budget: search.budget + 1500 };
  const fits = findOptions(searchCache.rooms, raised).length;
  const closest = [...searchCache.rooms]
    .filter((r) => r.free_beds > 0)
    .sort((a, b) => Math.abs(a.price_per_bed - search.budget) - Math.abs(b.price_per_bed - search.budget))[0];

  return (
    <Screen>
      <Header title="Options" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 24 }}>
          <EmptyArt />
          <Txt variant="title" style={{ textAlign: 'center' }}>No exact match</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>Nothing fits all your limits</Txt>
        </View>
        <Card
          onPress={() => {
            setSearch({ budget: raised.budget });
            navigation.replace('Loading');
          }}
          style={{ gap: 8 }}
        >
          <Txt variant="action" color={colors.teal}>Raise budget by Rs. 1,500 →</Txt>
          <Txt variant="bodySm">{`${fits} option${fits === 1 ? '' : 's'} fit${fits === 1 ? 's' : ''}`}</Txt>
        </Card>
        {closest && (
          <>
            <Txt variant="action">Closest matches</Txt>
            <Card>
              <Txt variant="bodySm">{`${closest.hostel_name}, Room ${closest.number} | ${formatRs(closest.price_per_bed)} | ${closest.walk_minutes} min`}</Txt>
            </Card>
          </>
        )}
      </ScrollView>
      <Footer>
        <Button
          label="Alert me when a bed opens"
          onPress={async () => {
            if (!profile) return;
            try {
              await createAlert(profile.id, search);
              toast('We’ll alert you when a matching bed opens');
            } catch (e) {
              toast(friendlyError(e));
            }
          }}
        />
      </Footer>
    </Screen>
  );
}
