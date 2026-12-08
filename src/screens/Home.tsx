import React from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, IconButton, Screen, Txt } from '../components/ui';
import { timeLeft } from '../data';
import { fetchHostelNames, fetchHostelRooms, friendlyError } from '../lib/api';
import { roomOption } from '../lib/matching';
import { RootParams } from '../navigation/ref';
import { searchCache } from './Search';
import { useApp } from '../state/AppContext';
import { PAD, colors, radius } from '../theme';

export function navigateTab(nav: { navigate: (n: never, p?: never) => void }, key: string) {
  const map: Record<string, keyof RootParams> = {
    Home: 'Home',
    Search: 'SearchForm',
    Holds: 'Holds',
    Profile: 'Profile',
    OwnerRequests: 'OwnerRequests',
    OwnerRooms: 'OwnerRooms',
    Settings: 'Settings',
  };
  nav.navigate(map[key] as never);
}

export function useRefreshing() {
  const { refresh } = useApp();
  const [refreshing, setRefreshing] = React.useState(false);
  return (
    <RefreshControl
      refreshing={refreshing}
      tintColor={colors.teal}
      onRefresh={async () => {
        setRefreshing(true);
        await refresh();
        setRefreshing(false);
      }}
    />
  );
}

export function Home({ navigation }: NativeStackScreenProps<RootParams, 'Home'>) {
  const { holds, notifications, now, profile, search, setSearch, setGroupNames, setGroup, favourites, toggleFavourite, toast } = useApp();
  const live = holds.filter((h) => (h.status === 'requested' || h.status === 'accepted') && (h.expiresAt ?? Infinity) > now);
  const first = profile?.full_name?.split(' ')[0] ?? '';
  const [saved, setSaved] = React.useState<{ id: string; name: string }[]>([]);
  const [opening, setOpening] = React.useState<string | null>(null);

  // A saved hostel reopens its own rooms, ignoring the current search filters.
  const openSaved = async (id: string) => {
    if (opening) return;
    setOpening(id);
    try {
      const rooms = await fetchHostelRooms(id);
      const free = rooms.filter((r) => r.free_beds > 0);
      if (!free.length) {
        toast('No free beds at this hostel right now');
        return;
      }
      searchCache.rooms = rooms;
      searchCache.options = free.map((r) => roomOption(r, search.mode === 'solo' ? 1 : search.groupSize));
      navigation.navigate('Options');
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setOpening(null);
    }
  };

  React.useEffect(() => {
    let liveReq = true;
    if (!favourites.length) {
      setSaved([]);
      return;
    }
    fetchHostelNames(favourites)
      .then((r) => liveReq && setSaved(r))
      .catch(() => undefined);
    return () => {
      liveReq = false;
    };
  }, [favourites]);

  const startSearch = (mode: 'group' | 'solo') => {
    setGroupNames([]);
    // Keep an existing group so its code can be reopened; solo searches never use it.
    if (mode === 'solo') setGroup(null);
    setSearch({ mode, groupSize: mode === 'solo' ? 1 : 4 });
    navigation.navigate('SearchForm');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 16, paddingHorizontal: PAD }}>
        {/* Brand mark, not a button – Home is already the current tab. */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 48, height: 48, borderRadius: radius.card, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="home" />
        </View>
        <Txt variant="title" style={{ flex: 1 }} numberOfLines={1}>{first ? `Hi ${first}` : 'Hi'}</Txt>
        <IconButton icon="user" label="Profile" bg={colors.tint} round onPress={() => navigation.navigate('Profile')} />
      </View>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} refreshControl={useRefreshing()}>
        <Card onPress={() => startSearch('group')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Icon name="users" size={32} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="action">Search as a group</Txt>
            <Txt variant="bodySm">Add friends, find beds together</Txt>
          </View>
          <Icon name="chevron" />
        </Card>
        <Card onPress={() => startSearch('solo')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Icon name="user" size={32} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt variant="action">Search solo</Txt>
            <Txt variant="bodySm">Match with lifestyle of roommates</Txt>
          </View>
          <Icon name="chevron" />
        </Card>

        <Txt variant="heading">Your holds</Txt>
        {live.length === 0 ? (
          <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, paddingVertical: 16 }}>
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>No active holds</Txt>
          </View>
        ) : (
          live.map((h) => (
            <Card key={h.id} style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="action">{`${h.hostel}, ${h.room}`}</Txt>
                <Txt variant="bodySm">{h.status === 'requested' ? `${h.beds} beds requested` : `${h.beds} beds held${h.visit ? ` · Visit ${h.visit}` : ''}`}</Txt>
                <Badge label={h.status === 'requested' ? 'Waiting for owner' : timeLeft(h.expiresAt!, now)} />
              </View>
              {h.status === 'accepted' && (
                <Button
                  label={h.visit ? 'Move in' : 'Visit'}
                  height={48}
                  width={80}
                  onPress={() => navigation.navigate(h.visit ? 'MoveIn' : 'VisitSlot', { holdId: h.id })}
                />
              )}
            </Card>
          ))
        )}

        <Txt variant="heading">Saved hostels</Txt>
        {saved.length === 0 ? (
          <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, paddingVertical: 16 }}>
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>Tap the heart on a result to save it</Txt>
          </View>
        ) : (
          saved.map((s) => (
            <Card key={s.id} onPress={() => openSaved(s.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="heart" size={18} color={colors.teal} />
              <Txt variant="action" style={{ flex: 1 }}>{s.name}</Txt>
              {opening === s.id ? (
                <Txt variant="caption" color={colors.secondary}>Opening…</Txt>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${s.name} from saved`}
                  onPress={() => toggleFavourite(s.id)}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name="heart" size={18} color={colors.secondary} />
                </Pressable>
              )}
            </Card>
          ))
        )}

        <Txt variant="heading">Alerts</Txt>
        {notifications.length === 0 ? (
          <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, paddingVertical: 16 }}>
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>No alerts yet</Txt>
          </View>
        ) : (
          notifications.slice(0, 5).map((n) => (
            <Card key={n.id} style={{ gap: 4 }}>
              <Txt variant="action">{n.title}</Txt>
              <Txt variant="bodySm">{n.body}</Txt>
            </Card>
          ))
        )}
      </ScrollView>
      <BottomNav active="Home" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}
