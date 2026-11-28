import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Logo } from '../components/Icon';
import { Button, Footer, Header, Screen, Txt } from '../components/ui';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';
import { RootParams, resetTo } from '../navigation/ref';

const EMAIL_RE = /^[a-z0-9._-]+@nu\.edu\.pk$/i;

export function Onboarding({ navigation }: NativeStackScreenProps<RootParams, 'Onboarding'>) {
  const { email, setEmail, toast } = useApp();
  const [error, setError] = useState(false);

  const submit = () => {
    if (!EMAIL_RE.test(email.trim())) {
      setError(true);
      return;
    }
    setError(false);
    navigation.navigate('VerifyEmail');
  };

  return (
    <Screen>
      <View style={{ minHeight: 56, paddingHorizontal: PAD, flexDirection: 'row', alignItems: 'center' }}>
        <Button label="Skip" variant="text" height={48} width={64} onPress={() => resetTo('Home')} />
      </View>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: PAD, paddingBottom: PAD }}>
        <View style={{ alignItems: 'center', gap: 8, width: '100%' }}>
          <Logo />
          <Txt variant="title" style={{ textAlign: 'center' }}>Basera</Txt>
          <Txt variant="heading" style={{ textAlign: 'center' }}>Find a bed, not just a hostel</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>See free beds, rent and facilities</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }} accessibilityLabel="Page 1 of 3">
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i === 1 ? colors.teal : colors.divider }} />
          ))}
        </View>
        <View style={{ width: '100%', gap: 4 }}>
          <TextInput
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setError(false);
            }}
            placeholder="24p-0621@nu.edu.pk"
            placeholderTextColor={colors.secondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="University email"
            style={{
              height: 56,
              borderRadius: radius.card,
              borderWidth: 1,
              borderColor: error ? colors.amber : colors.divider,
              backgroundColor: colors.white,
              paddingHorizontal: 16,
              fontFamily: fonts.regular,
              fontSize: 16,
              color: colors.ink,
            }}
          />
          {error && <Txt variant="caption" color={colors.secondary}>Use your FAST email ending in @nu.edu.pk</Txt>}
        </View>
        <Button label="Continue with university email" onPress={submit} style={{ width: '100%' }} />
      </View>
      <View style={{ paddingHorizontal: PAD, paddingBottom: PAD }}>
        <Txt variant="caption" color={colors.secondary} style={{ textAlign: 'center' }}>FAST students only</Txt>
      </View>
    </Screen>
  );
}

export function VerifyEmail({ navigation }: NativeStackScreenProps<RootParams, 'VerifyEmail'>) {
  const { email, toast } = useApp();
  const [code, setCode] = useState('');
  const ref = useRef<TextInput>(null);
  const shownEmail = email || '24p-0621@nu.edu.pk';

  return (
    <Screen>
      <Header title="Check your email" onBack={navigation.goBack} />
      <View style={{ flex: 1, paddingHorizontal: PAD, paddingTop: 16, gap: 16 }}>
        <Txt variant="body">{`We sent a 6-digit code to\n${shownEmail}`}</Txt>
        <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Verification code">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <View
                key={i}
                style={{
                  width: 50,
                  height: 56,
                  borderRadius: radius.card,
                  borderWidth: i === code.length ? 2 : 1,
                  borderColor: i === code.length ? colors.teal : colors.divider,
                  backgroundColor: colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Txt variant="heading">{code[i] ?? ''}</Txt>
              </View>
            ))}
          </View>
          <TextInput
            ref={ref}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
            textContentType="oneTimeCode"
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
          />
        </Pressable>
        <Button label="Resend code" variant="text" onPress={() => toast('Code sent again')} />
      </View>
      <Footer>
        <Button label="Verify" disabled={code.length !== 6} onPress={() => resetTo('Home')} />
      </Footer>
    </Screen>
  );
}
