import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { EmptyArt, Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, Chip, Footer, Header, Screen, Skeleton, Slider, Txt } from '../components/ui';
import { ALL_FACILITIES, BUDGET_MAX, DISTANCE_MAX, Facility, defaultSearch, rent } from '../data';
import { GroupMember, createAlert, createGroup, fetchGroupMembers, fetchRooms, friendlyError, joinGroup } from '../lib/api';
import { Option, RoomAvail, findOptions, roomOption } from '../lib/matching';
import { RootParams, navigateTab } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';

const round = (v: number, step: number) => Math.round(v / step) * step;

// Search results are shared between Loading -> Options/Empty -> RoomDetail.
export const searchCache: { rooms: RoomAvail[]; options: Option[] } = { rooms: [], options: [] };

export function SearchForm({ navigation }: NativeStackScreenProps<RootParams, 'SearchForm'>) {
  const { search, setSearch } = useApp();
  const group = search.mode === 'group';
  const [tuning, setTuning] = useState(false);
  const budget = Math.max(500, round(search.budget, 500));
  const setPri = (k: keyof typeof search.priorities, v: number) => setSearch({ priorities: { ...search.priorities, [k]: v } });
  const toggle = (f: Facility) =>
    setSearch({ facilities: search.facilities.includes(f) ? search.facilities.filter((x) => x !== f) : [...search.facilities, f] });
  // Clear the filters without resetting the mode or group size.
  const reset = () =>
    setSearch({
      budget: defaultSearch.budget,
      distance: defaultSearch.distance,
      facilities: defaultSearch.facilities,
      gender: defaultSearch.gender,
      priorities: defaultSearch.priorities,
    });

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
      <Header
        title={group ? 'Search as a group' : 'Search solo'}
        onBack={navigation.canGoBack() ? navigation.goBack : undefined}
        right={
          <Pressable accessibilityRole="button" onPress={reset} style={{ height: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Txt variant="label" color={colors.teal}>Reset</Txt>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        {group && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Txt variant="action" style={{ flex: 1 }}>Group size</Txt>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              {stepBtn('minus', () => setSearch({ groupSize: Math.max(2, search.groupSize - 1) }), 'Decrease group size')}
              <View style={{ minWidth: 48, minHeight: 48, paddingHorizontal: 8, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
                <Txt variant="heading">{search.groupSize}</Txt>
              </View>
              {stepBtn('plus', () => setSearch({ groupSize: Math.min(6, search.groupSize + 1) }), 'Increase group size')}
            </View>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Txt variant="label">{`Budget per bed: ${rent(budget)}`}</Txt>
          <Slider
            label="Budget per bed"
            value={search.budget / BUDGET_MAX}
            valueText={`${rent(budget)} per bed`}
            onChange={(v) => setSearch({ budget: Math.max(500, round(v * BUDGET_MAX, 500)) })}
          />
          <Txt variant="caption" color={colors.secondary}>{`Rs 500 – Rs ${BUDGET_MAX.toLocaleString('en-US')} per month`}</Txt>
        </View>
        <View style={{ gap: 8 }}>
          <Txt variant="label">{`Max distance: ${search.distance} min walk`}</Txt>
          <Slider
            label="Max distance"
            value={search.distance / DISTANCE_MAX}
            valueText={`${search.distance} minute walk`}
            onChange={(v) => setSearch({ distance: Math.max(1, Math.round(v * DISTANCE_MAX)) })}
          />
          <Txt variant="caption" color={colors.secondary}>{`1 – ${DISTANCE_MAX} min walk`}</Txt>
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
          <Txt variant="action">Hostel type</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                ['any', 'Any'],
                ['boys', 'Boys'],
                ['girls', 'Girls'],
              ] as const
            ).map(([g, label]) => (
              <Chip key={g} label={label} selected={search.gender === g} onPress={() => setSearch({ gender: g })} />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: tuning }}
            onPress={() => setTuning((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 }}
          >
            <View style={{ flex: 1 }}>
              <Txt variant="action">Fine-tune ranking</Txt>
              <Txt variant="caption" color={colors.secondary}>How much price, distance and facilities count</Txt>
            </View>
            <Icon name={tuning ? 'minus' : 'plus'} />
          </Pressable>
          {tuning && (
            <>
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
                    <Slider
                      label={`${label} importance`}
                      value={search.priorities[k]}
                      valueText={`${Math.round(search.priorities[k] * 100)} percent`}
                      onChange={(v) => setPri(k, v)}
                    />
                  </View>
                  <Txt variant="label" color={colors.secondary} style={{ width: 40, textAlign: 'right' }}>
                    {`${Math.round(search.priorities[k] * 100)}%`}
                  </Txt>
                </View>
              ))}
              <Txt variant="caption" color={colors.secondary}>Higher means it counts more when options are ranked.</Txt>
            </>
          )}
        </View>
      </ScrollView>
      <Footer>
        <Button label="Show options" onPress={() => navigation.navigate(search.mode === 'group' ? 'InviteFriends' : 'Loading')} />
      </Footer>
      <BottomNav active="Search" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function InviteFriends({ navigation }: NativeStackScreenProps<RootParams, 'InviteFriends'>) {
  const { groupNames, setGroupNames, search, profile, toast, group, setGroup } = useApp();
  const [draft, setDraft] = useState('');
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [codeFailed, setCodeFailed] = useState(false);
  const others = search.groupSize - 1;

  // Save the group in the database so friends can join with the group code.
  const makeGroup = useCallback(() => {
    setCreating(true);
    createGroup(search.groupSize)
      .then((g) => {
        setGroup(g);
        setCodeFailed(false);
      })
      .catch(() => setCodeFailed(true))
      .finally(() => setCreating(false));
  }, [search.groupSize, setGroup]);

  useEffect(() => {
    if (!group) makeGroup();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while this screen is open: friends who joined appear and join the booking group.
  useEffect(() => {
    if (!group) return;
    let live = true;
    const load = async () => {
      try {
        const m = await fetchGroupMembers(group.id);
        if (!live) return;
        setMembers(m);
        setGroupNames((prev) => {
          const merged = [...prev];
          for (const x of m) {
            if (!x.is_you && !merged.includes(x.name) && merged.length < others) merged.push(x.name);
          }
          return merged.length === prev.length ? prev : merged;
        });
      } catch {
        // Polling errors are harmless; the next tick retries.
      }
    };
    load();
    const t = setInterval(load, 6000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [group?.id, others]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    const n = draft.trim();
    if (!n) return;
    if (groupNames.length >= others) {
      toast(`Your group is ${search.groupSize} people, so ${others} friends fit`, 'error');
      return;
    }
    setGroupNames([...groupNames, n]);
    setDraft('');
  };

  const join = async () => {
    const code = joinCode.trim();
    // 4 digits for older groups, 6 for groups created after migration 005.
    if (!/^\d{4,6}$/.test(code)) return toast('Enter the group code', 'error');
    setJoining(true);
    try {
      const id = await joinGroup(code);
      setGroup({ id, code });
      setJoinCode('');
      toast('Joined the group');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setJoining(false);
    }
  };

  const joined = members.filter((m) => !m.is_you);
  const typed = groupNames.filter((n) => !joined.some((m) => m.name === n));

  return (
    <Screen>
      <Header title="Invite your group" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Txt variant="body">Friends join with the code below. You can also type names as a reminder – they do not join on their own.</Txt>
        <Txt variant="bodySm" color={colors.secondary}>{`${joined.length} of ${others} friend${others === 1 ? '' : 's'} joined`}</Txt>
        <View style={{ gap: 8, marginTop: 8 }}>
          <Txt variant="bodySm">Share this code with your friends</Txt>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <View style={{ flex: 1, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, justifyContent: 'center', paddingHorizontal: 16 }}>
              <Txt variant="bodySm">
                {group ? `Basera group ${group.code}` : codeFailed ? 'Could not create a code' : 'Creating your code…'}
              </Txt>
            </View>
            <Button
              label={codeFailed ? 'Retry' : 'Copy'}
              variant="secondary"
              height={48}
              width={88}
              disabled={creating || (!group && !codeFailed)}
              onPress={async () => {
                if (codeFailed) return makeGroup();
                if (!group) return;
                await Clipboard.setStringAsync(`Join my Basera group ${group.code}: we are looking for ${search.groupSize} beds together.`);
                toast('Copied');
              }}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="user" />
          </View>
          <Txt variant="action" style={{ flex: 1 }}>{`${profile?.full_name ?? 'You'} (you)`}</Txt>
        </View>
        {joined.map((m) => (
          <View key={m.student_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="user" />
            </View>
            <Txt variant="action" style={{ flex: 1 }}>{m.name}</Txt>
            <Badge label="Joined" tone="teal" />
          </View>
        ))}
        {typed.map((n) => (
          <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="user" />
            </View>
            <Txt variant="action" style={{ flex: 1 }}>{n}</Txt>
            <Button label="Remove" variant="secondary" height={48} width={88} onPress={() => setGroupNames(groupNames.filter((x) => x !== n))} />
          </View>
        ))}
        {joined.length + typed.length < others && (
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
        <View style={{ gap: 8 }}>
          <Txt variant="bodySm">Have a group code?</Txt>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <TextInput
              value={joinCode}
              onChangeText={(t) => setJoinCode(t.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              placeholderTextColor={colors.secondary}
              keyboardType="number-pad"
              maxLength={6}
              accessibilityLabel="Group code"
              style={{ flex: 1, height: 48, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.ink }}
            />
            <Button label={joining ? 'Joining…' : 'Join'} variant="secondary" height={48} width={88} disabled={joining} onPress={join} />
          </View>
        </View>
      </ScrollView>
      <Footer>
        <Button label="Continue to results" onPress={() => navigation.navigate('Loading')} />
      </Footer>
    </Screen>
  );
}

export function Loading({ navigation }: NativeStackScreenProps<RootParams, 'Loading'>) {
  const { search, profile } = useApp();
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
        searchCache.options = findOptions(rooms, search, Date.now(), profile);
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
  const { search, favourites, toggleFavourite } = useApp();
  const opts = searchCache.options;
  const who = search.mode === 'solo' ? 'you' : `${search.groupSize} people`;
  const [selected, setSelected] = useState<string[]>([]);
  const toggleCompare = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 2 ? s : [...s, id]));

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
        <Txt variant="caption" color={colors.secondary}>
          {`${rent(search.budget)} · up to ${search.distance} min walk · ${
            search.facilities.length ? search.facilities.join(', ') : 'any facilities'
          } · ${search.gender === 'any' ? 'any hostel' : search.gender}`}
        </Txt>
        {opts.map((o) => {
          const saved = favourites.includes(o.parts[0].hostelId);
          const picked = selected.includes(o.id);
          return (
            <Card
              key={o.id}
              borderColor={o.best ? colors.teal : colors.divider}
              onPress={() => navigation.navigate('RoomDetail', { optionId: o.id })}
              style={{ gap: 4, minHeight: o.best ? 192 : 168 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>{o.best ? <Badge label="Best match" tone="teal" /> : null}</View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={saved ? 'Remove from saved' : 'Save hostel'}
                  onPress={() => toggleFavourite(o.parts[0].hostelId)}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name="heart" color={saved ? colors.teal : colors.secondary} />
                </Pressable>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: picked }}
                  accessibilityLabel="Select to compare"
                  onPress={() => toggleCompare(o.id)}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.teal, backgroundColor: picked ? colors.teal : colors.white, alignItems: 'center', justifyContent: 'center' }}>
                    {picked && <Icon name="check" size={14} color={colors.white} />}
                  </View>
                </Pressable>
              </View>
              <Txt variant="action">{o.title}</Txt>
              <Txt variant="bodySm" color={colors.secondary}>{o.where}</Txt>
              <Txt variant="action">{`${rent(o.price)} per person`}</Txt>
              <Txt variant="bodySm" color={colors.secondary}>{`${o.walk} min walk · ${o.freeBeds}`}</Txt>
              <Txt variant="captionMedium" color={colors.teal}>{o.confirmed}</Txt>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Txt variant="captionMedium" color={colors.teal} style={{ flexShrink: 1 }}>{o.footer}</Txt>
                <Txt variant="label" color={colors.teal}>Open ›</Txt>
              </View>
            </Card>
          );
        })}
      </ScrollView>
      <Footer>
        {selected.length === 2 && <Button label="Compare 2 options" onPress={() => navigation.navigate('Compare', { ids: selected })} />}
        <Button label="No match? See what to relax" variant="text" onPress={() => navigation.navigate('Empty')} />
      </Footer>
    </Screen>
  );
}

export function Compare({ navigation, route }: NativeStackScreenProps<RootParams, 'Compare'>) {
  const opts = route.params.ids
    .map((id) => searchCache.options.find((o) => o.id === id))
    .filter(Boolean) as Option[];

  if (opts.length < 2) {
    return (
      <Screen>
        <Header title="Compare" onBack={navigation.goBack} />
        <View style={{ padding: PAD }}>
          <Txt variant="body">These results are out of date. Go back and search again.</Txt>
        </View>
      </Screen>
    );
  }

  const rows: [string, (o: Option) => string][] = [
    ['Where', (o) => o.where],
    ['Price / person', (o) => rent(o.price)],
    ['Walk', (o) => `${o.walk} min`],
    ['Free beds', (o) => o.freeBeds],
    ['Confirmed', (o) => o.confirmed],
    ['Roommate fit', (o) => `${Math.round(o.fit * 100)}%`],
    ['Facilities', (o) => o.facilities.join(', ') || '—'],
  ];

  return (
    <Screen>
      <Header title="Compare options" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ width: 88 }} />
          {opts.map((o) => (
            <View key={o.id} style={{ flex: 1, gap: 4 }}>
              <Txt variant="action">{o.title}</Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${o.title}`}
                onPress={() => navigation.navigate('RoomDetail', { optionId: o.id })}
                hitSlop={{ top: 6, bottom: 6 }}
                style={{ minHeight: 36, justifyContent: 'center' }}
              >
                <Txt variant="label" color={colors.teal}>Open ›</Txt>
              </Pressable>
            </View>
          ))}
        </View>
        {rows.map(([label, get]) => {
          // Differences are what the student is here to compare; equal rows stay quiet.
          const differs = new Set(opts.map(get)).size > 1;
          return (
            <View key={label} style={{ flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8 }}>
              <Txt variant="label" color={differs ? colors.ink : colors.secondary} style={{ width: 88 }}>{label}</Txt>
              {opts.map((o) => (
                <Txt
                  key={o.id}
                  variant={differs ? 'label' : 'bodySm'}
                  color={differs ? colors.ink : colors.secondary}
                  style={{ flex: 1 }}
                >
                  {get(o)}
                </Txt>
              ))}
            </View>
          );
        })}
      </ScrollView>
      <Footer>
        <Button label="Back to options" variant="secondary" onPress={() => navigation.goBack()} />
      </Footer>
    </Screen>
  );
}

export function Empty({ navigation }: NativeStackScreenProps<RootParams, 'Empty'>) {
  const { search, setSearch, profile, toast } = useApp();
  const raised = { ...search, budget: Math.min(BUDGET_MAX, search.budget + 1500) };
  const fits = findOptions(searchCache.rooms, raised, Date.now(), profile).length;
  const sameType = searchCache.rooms.filter(
    (r) =>
      search.gender === 'any' || !r.hostel_gender || r.hostel_gender === 'mixed' || r.hostel_gender === search.gender,
  );
  const closest = sameType
    .filter((r) => r.free_beds > 0)
    .sort((a, b) => Math.abs(a.price_per_bed - search.budget) - Math.abs(b.price_per_bed - search.budget))
    .slice(0, 3);

  // Closest rooms are not real options, so add one to the shared cache before opening details.
  const open = (r: RoomAvail) => {
    const o = roomOption(r, search.mode === 'solo' ? 1 : search.groupSize, Date.now(), profile);
    searchCache.options = [o, ...searchCache.options.filter((x) => x.id !== o.id)];
    navigation.navigate('RoomDetail', { optionId: o.id });
  };

  return (
    <Screen>
      <Header title="Options" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 24 }}>
          <EmptyArt />
          <Txt variant="title" style={{ textAlign: 'center' }}>No exact match</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>Nothing fits all your limits</Txt>
        </View>
        <Card style={{ gap: 8 }}>
          <Txt variant="action">{`Budget per bed: ${rent(search.budget)}`}</Txt>
          <Slider
            label="Budget per bed"
            value={Math.min(1, search.budget / BUDGET_MAX)}
            valueText={`${rent(search.budget)} per bed`}
            onChange={(v) => setSearch({ budget: Math.max(500, round(v * BUDGET_MAX, 500)) })}
          />
          <Button label="Search with this budget" variant="secondary" height={48} onPress={() => navigation.replace('Loading')} />
        </Card>
        {raised.budget > search.budget && fits > 0 && (
          <Card
            onPress={() => {
              setSearch({ budget: raised.budget });
              navigation.replace('Loading');
            }}
            style={{ gap: 8 }}
          >
            <Txt variant="action" color={colors.teal}>{`Raise budget to ${rent(raised.budget)} →`}</Txt>
            <Txt variant="bodySm">{`${fits} option${fits === 1 ? '' : 's'} fit${fits === 1 ? 's' : ''}`}</Txt>
          </Card>
        )}
        {closest.length > 0 && (
          <>
            <Txt variant="action">Closest matches</Txt>
            {closest.map((r) => (
              <Card key={r.room_id} onPress={() => open(r)} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Txt variant="action" style={{ flex: 1 }}>{`${r.hostel_name}, Room ${r.number}`}</Txt>
                  <Txt variant="label" color={colors.teal}>Open ›</Txt>
                </View>
                <Txt variant="bodySm" color={colors.secondary}>
                  {`${rent(r.price_per_bed)} · ${r.walk_minutes} min walk · ${r.free_beds} bed${r.free_beds === 1 ? '' : 's'} free`}
                </Txt>
              </Card>
            ))}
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
              toast(friendlyError(e), 'error');
            }
          }}
        />
      </Footer>
    </Screen>
  );
}
