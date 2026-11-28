import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon } from '../components/Icon';
import { Badge, BottomNav, Button, Card, Footer, Header, Screen, Segmented, Slider, Txt } from '../components/ui';
import { expiredAgo, timeLeft } from '../data';
import { RootParams, resetTo } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, radius } from '../theme';
import { navigateTab } from './Home';

export function Holds({ navigation }: NativeStackScreenProps<RootParams, 'Holds'>) {
  const { holds, now, requestRelease } = useApp();
  const active = holds.filter((h) => h.expiresAt > now);
  const expired = holds.filter((h) => h.expiresAt <= now);
  return (
    <Screen>
      <Header title="Your holds" />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        {active.map((h) => (
          <Card key={h.id} style={{ gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate(h.visit ? 'MoveIn' : 'VisitSlot', { holdId: h.id })}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="action">{`${h.hostel}, ${h.room}`}</Txt>
                <Txt variant="bodySm">{`${h.beds} beds`}</Txt>
              </View>
              <Badge label={timeLeft(h.expiresAt, now)} />
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Button
                label={h.visit ? 'Move in' : 'Book visit'}
                height={56}
                style={{ flex: 1 }}
                onPress={() => navigation.navigate(h.visit ? 'MoveIn' : 'VisitSlot', { holdId: h.id })}
              />
              <Button label="Release" variant="secondary" style={{ flex: 1 }} onPress={() => requestRelease(h.id)} />
            </View>
          </Card>
        ))}
        {expired.map((h) => (
          <View key={h.id} style={{ backgroundColor: colors.divider, borderRadius: radius.card, padding: 16, gap: 8 }}>
            <Txt variant="action" color={colors.secondary}>Expired hold</Txt>
            <Txt variant="bodySm" color={colors.secondary}>{expiredAgo(h.expiresAt, now)}</Txt>
          </View>
        ))}
        {holds.length === 0 && <Txt variant="body" color={colors.secondary}>No holds yet</Txt>}
      </ScrollView>
      <BottomNav active="Holds" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function Profile({ navigation }: NativeStackScreenProps<RootParams, 'Profile'>) {
  const [sleep, setSleep] = useState(120 / 342);
  const [study, setStudy] = useState('Quiet');
  const [smoking, setSmoking] = useState('No');

  const row = (label: string, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', height: 56, gap: 16, borderBottomWidth: 1, borderBottomColor: colors.divider }}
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
            <Txt variant="action">Hamza Khan</Txt>
            <Txt variant="bodySm">BS CS - 24P-0621</Txt>
          </View>
          <Button label="Edit" variant="secondary" height={48} width={64} onPress={() => Alert.alert('Edit profile', 'Profile editing is not wired up yet.')} />
        </View>
        <Txt variant="heading">My lifestyle</Txt>
        <View style={{ gap: 8 }}>
          <Txt variant="label">Sleeps</Txt>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="caption" color={colors.secondary}>early</Txt>
            <Txt variant="caption" color={colors.secondary}>late</Txt>
          </View>
          <Slider label="Sleep time" value={sleep} onChange={setSleep} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Txt variant="label" style={{ flex: 1 }}>Study</Txt>
          <Segmented options={['Quiet', 'Social']} value={study} onChange={setStudy} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Txt variant="label" style={{ flex: 1 }}>Smoking</Txt>
          <Segmented options={['No', 'Yes']} value={smoking} onChange={setSmoking} />
        </View>
        <View>
          {row('Past groups')}
          {row('Settings', () => navigation.navigate('Settings'))}
        </View>
      </ScrollView>
      <BottomNav active="Profile" onNavigate={(k) => navigateTab(navigation as never, k)} />
    </Screen>
  );
}

export function Settings({ navigation }: NativeStackScreenProps<RootParams, 'Settings'>) {
  const [t, setT] = useState({ hold: true, bed: true, invites: true });
  const toggleRow = (label: string, key: keyof typeof t) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 56, gap: 16 }}>
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <Switch
        accessibilityLabel={label}
        value={t[key]}
        onValueChange={(v) => setT((s) => ({ ...s, [key]: v }))}
        trackColor={{ false: colors.divider, true: colors.teal }}
        thumbColor={colors.white}
      />
    </View>
  );
  const linkRow = (label: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => Alert.alert(label, 'Not available yet.')}
      style={{ flexDirection: 'row', alignItems: 'center', height: 56, gap: 16, borderBottomWidth: 1, borderBottomColor: colors.divider }}
    >
      <Txt variant="body" style={{ flex: 1 }}>{label}</Txt>
      <Icon name="chevron" />
    </Pressable>
  );
  return (
    <Screen>
      <Header title="Settings" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View>
          {toggleRow('Hold-expiry reminders', 'hold')}
          {toggleRow('New-bed alerts', 'bed')}
          {toggleRow('Group invites', 'invites')}
        </View>
        <View>
          {linkRow('Language: English')}
          {linkRow('Units: minutes walk')}
          {linkRow('About')}
        </View>
      </ScrollView>
      <Footer>
        <Button label="Log out" variant="secondary" onPress={() => resetTo('Onboarding')} />
      </Footer>
    </Screen>
  );
}
