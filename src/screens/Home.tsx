import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, IconButton, Screen, Txt } from '../components/ui';
import { timeLeft } from '../data';
import { fetchHostelNames } from '../lib/api';
import { RootParams } from '../navigation/ref';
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
  const { holds, notifications, now, profile, setSearch, setGroupNames, setGroup, favourites } = useApp();
  const live = holds.filter((h) => (h.status === 'requested' || h.status === 'accepted') && (h.expiresAt ?? Infinity) > now);
  const first = profile?.full_name?.split(' ')[0] ?? '';
  const [saved, setSaved] = React.useState<{ id: string; name: string }[]>([]);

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
    setGroup(null);
    setSearch({ mode, groupSize: mode === 'solo' ? 1 : 4 });
    navigation.navigate('SearchForm');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 16, paddingHorizontal: PAD }}>
        <IconButton icon="home" label="Home" bg={colors.tint} />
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
                <Txt variant="bodySm">{h.status === 'requested' ? `${h.beds} beds requested` : `${h.beds} beds held`}</Txt>
                <Badge label={h.status === 'requested' ? 'Waiting for owner' : timeLeft(h.expiresAt!, now)} />
              </View>
              {h.status === 'accepted' && (
                <Button
                  label="Visit"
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
            <Card key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="heart" size={18} color={colors.teal} />
              <Txt variant="action" style={{ flex: 1 }}>{s.name}</Txt>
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
