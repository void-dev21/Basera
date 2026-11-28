import React from 'react';
import { ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, IconButton, Screen, Txt } from '../components/ui';
import { timeLeft } from '../data';
import { RootParams } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, radius } from '../theme';

export function navigateTab(nav: { navigate: (n: never, p?: never) => void }, key: string) {
  const map: Record<string, keyof RootParams> = { Home: 'Home', Search: 'SearchForm', Holds: 'Holds', Profile: 'Profile' };
  nav.navigate(map[key] as never);
}

export function Home({ navigation }: NativeStackScreenProps<RootParams, 'Home'>) {
  const { holds, alerts, now, setSearch, resetInvites } = useApp();
  const active = holds.filter((h) => h.expiresAt > now);

  const startSearch = (mode: 'group' | 'solo') => {
    resetInvites();
    setSearch({ mode, groupSize: mode === 'solo' ? 1 : 4 });
    navigation.navigate('SearchForm');
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 16, paddingHorizontal: PAD }}>
        <IconButton icon="home" label="Home" bg={colors.tint} />
        <Txt variant="title" style={{ flex: 1 }}>Hi Hamza</Txt>
        <IconButton icon="user" label="Profile" bg={colors.tint} round onPress={() => navigation.navigate('Profile')} />
      </View>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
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
        {active.length === 0 ? (
          <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, paddingVertical: 16 }}>
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>No active holds</Txt>
          </View>
        ) : (
          active.map((h) => (
            <Card key={h.id} style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="action">{`${h.hostel}, ${h.room}`}</Txt>
                <Txt variant="bodySm">{`${h.beds} beds held`}</Txt>
                <Badge label={timeLeft(h.expiresAt, now)} />
              </View>
              <Button
                label="Visit"
                height={48}
                width={80}
                onPress={() => navigation.navigate(h.visit ? 'MoveIn' : 'VisitSlot', { holdId: h.id })}
              />
            </Card>
          ))
        )}

        <Txt variant="heading">Alerts</Txt>
        {alerts.length === 0 ? (
          <View style={{ backgroundColor: colors.divider, borderRadius: radius.card, paddingVertical: 16 }}>
            <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>No alerts yet</Txt>
          </View>
        ) : (
          alerts.map((a, i) => (
            <Card key={i}>
              <Txt variant="bodySm">{a}</Txt>
            </Card>
          ))
        )}
      </ScrollView>
      <BottomNav active="Home" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}
