import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ErrorAlert, Icon, SuccessTick } from '../components/Icon';
import { Badge, Button, Card, Footer, Header, Screen, Txt } from '../components/ui';
import { VISIT_DAYS, VISIT_TIMES, getOption, timeLeft, visitDate } from '../data';
import { RootParams, goHome } from '../navigation/ref';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';

export function RoomDetail({ navigation, route }: NativeStackScreenProps<RootParams, 'RoomDetail'>) {
  const { search, invited, addHold } = useApp();
  const [busy, setBusy] = useState(false);
  const opt = getOption(route.params.optionId, search);
  const beds = search.mode === 'solo' ? 1 : search.groupSize;

  // Mock owner response: Al-Noor Room 12 accepts; the others lose a bed to another student.
  const request = () => {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      if (opt.id === 'opt1') {
        addHold({
          id: `h${Date.now()}`,
          hostel: opt.hostel,
          room: opt.room,
          beds,
          price: opt.price,
          expiresAt: Date.now() + 48 * 3600 * 1000,
          group: ['Hamza', ...invited],
        });
        navigation.replace('Booking');
      } else {
        navigation.navigate('RequestFailed', { message: 'Another student booked bed 3\na minute ago' });
      }
    }, 900);
  };

  return (
    <Screen>
      <Header title={`${opt.hostel} - ${opt.room}`} onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <View style={{ height: 208, borderRadius: radius.card, backgroundColor: colors.divider, overflow: 'hidden' }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="image" size={64} color={colors.secondary} />
          </View>
          <View style={{ height: 40, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center' }}>
            <Txt variant="heading">{`${beds} BED${beds === 1 ? '' : 'S'} FREE`}</Txt>
          </View>
        </View>
        <Txt variant="action" style={{ textAlign: 'center' }}>{`Rs ${opt.price.toLocaleString('en-US')} per bed | ${opt.walk} min walk`}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: Math.min(beds, 4) }).map((_, i) => (
            <View
              key={i}
              accessibilityLabel={`Bed ${i + 1} free`}
              style={{ flex: 1, height: 88, borderRadius: radius.card, borderWidth: 1, borderColor: colors.bedBorder, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Icon name="check" />
              <Txt variant="label" color={colors.teal}>Free</Txt>
            </View>
          ))}
        </View>
        <Txt variant="heading">Facilities</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 8 }}>
          {opt.facilities.map((f) => (
            <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, width: '31%' }}>
              <Icon name="check" size={16} color={colors.ink} />
              <Txt variant="label">{f}</Txt>
            </View>
          ))}
        </View>
      </ScrollView>
      <Footer>
        <Txt variant="caption" color={colors.secondary} style={{ textAlign: 'center' }}>Owner confirmed vacancy 2 days ago</Txt>
        <Button label={busy ? 'Requesting…' : 'Request beds'} disabled={busy} onPress={request} />
      </Footer>
    </Screen>
  );
}

export function Booking({ navigation }: NativeStackScreenProps<RootParams, 'Booking'>) {
  const { holds, now, requestRelease } = useApp();
  const hold = holds.find((h) => h.expiresAt > now);
  useEffect(() => {
    if (!hold) goHome();
  }, [hold]);
  if (!hold) return null;
  return (
    <Screen>
      <Header home />
      <View style={{ flex: 1, padding: PAD, justifyContent: 'center', gap: 24 }}>
        <View style={{ alignItems: 'center', gap: 16 }}>
          <SuccessTick />
          <Txt variant="title" style={{ textAlign: 'center' }}>Beds held!</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>The owner accepted your request</Txt>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Badge label={timeLeft(hold.expiresAt, now)} />
        </View>
        <Card style={{ gap: 8 }}>
          <Txt variant="action">{`${hold.hostel}, ${hold.room}`}</Txt>
          <Txt variant="action">{`${hold.beds} beds | Rs ${hold.price.toLocaleString('en-US')} each`}</Txt>
          <Txt variant="bodySm">{`Group: ${hold.group.join(', ')}`}</Txt>
        </Card>
      </View>
      <Footer>
        <Button label="Book a visit slot" onPress={() => navigation.navigate('VisitSlot', { holdId: hold.id })} />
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
        <Txt variant="title" style={{ textAlign: 'center' }}>Request Failed</Txt>
        <Txt variant="body" style={{ textAlign: 'center' }}>{route.params.message}</Txt>
      </View>
      <Footer>
        <View style={{ backgroundColor: colors.tint, borderRadius: radius.card, padding: 16 }}>
          <Txt variant="bodySm" style={{ textAlign: 'center' }}>Nothing was held. You were not charged</Txt>
        </View>
        <Button label="Try Again" onPress={navigation.goBack} />
        <Button label="Go Back" variant="secondary" onPress={() => navigation.navigate('Options')} />
      </Footer>
    </Screen>
  );
}

export function VisitSlot({ navigation, route }: NativeStackScreenProps<RootParams, 'VisitSlot'>) {
  const { holds, now, updateHold, toast } = useApp();
  const hold = holds.find((h) => h.id === route.params.holdId);
  const [day, setDay] = useState<(typeof VISIT_DAYS)[number] | null>(null);
  const [time, setTime] = useState<(typeof VISIT_TIMES)[number] | null>(null);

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

  return (
    <Screen>
      <Header title="Book a visit slot" onBack={navigation.goBack} />
      <View style={{ flex: 1, padding: PAD, paddingTop: 16, gap: 16 }}>
        {hold && (
          <Txt variant="label">{`${hold.hostel}, ${hold.room.replace('Rm', 'Room')} - Beds held ${timeLeft(hold.expiresAt, now).replace(' left', '')}`}</Txt>
        )}
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>{VISIT_DAYS.map((d) => pill(d, day === d, () => setDay(d)))}</View>
          <View style={{ flexDirection: 'row', gap: 8 }}>{VISIT_TIMES.map((t) => pill(t, time === t, () => setTime(t)))}</View>
        </View>
      </View>
      <Footer>
        <Button
          label="Confirm slot"
          disabled={!day || !time}
          onPress={() => {
            if (!hold || !day || !time) return;
            updateHold(hold.id, { visit: `${visitDate(day)}, ${time}` });
            toast('Visit booked');
            goHome();
          }}
        />
      </Footer>
    </Screen>
  );
}

const CHECKS = ['Room checked', 'Security checked', 'Hot water works', 'Internet speed ok'];

export function MoveIn({ navigation, route }: NativeStackScreenProps<RootParams, 'MoveIn'>) {
  const { holds, requestRelease, toast } = useApp();
  const hold = holds.find((h) => h.id === route.params.holdId);
  const [done, setDone] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  return (
    <Screen>
      <Header title="Confirm Move-In After Visit" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }}>
        <Txt variant="body">{`Visit: ${hold?.visit ?? 'Not booked yet'}`}</Txt>
        <View>
          {CHECKS.map((c) => {
            const on = done.includes(c);
            return (
              <Pressable
                key={c}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => setDone((d) => (on ? d.filter((x) => x !== c) : [...d, c]))}
                style={{ flexDirection: 'row', alignItems: 'center', height: 48, gap: 8 }}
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
        <View style={{ minHeight: 104, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, padding: 16 }}>
          <ReactNotes value={notes} onChange={setNotes} />
        </View>
      </ScrollView>
      <Footer>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tint, borderRadius: radius.card, height: 48, paddingHorizontal: 12 }}>
          <Icon name="info" />
          <Txt variant="label">No payment needed now</Txt>
        </View>
        <Button
          label="Confirm move-in"
          onPress={() => {
            toast('Move-in confirmed');
            goHome();
          }}
        />
        <Button label="Release beds" variant="secondary" onPress={() => hold && requestRelease(hold.id)} />
      </Footer>
    </Screen>
  );
}

function ReactNotes({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      multiline
      placeholder="Notes for the group…"
      placeholderTextColor={colors.secondary}
      accessibilityLabel="Notes for the group"
      style={{ fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink, minHeight: 72, textAlignVertical: 'top' }}
    />
  );
}
