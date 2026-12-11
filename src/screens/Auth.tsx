import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Icon, Logo } from '../components/Icon';
import { Button, Footer, Header, Screen, Txt } from '../components/ui';
import { EMAIL_CODES_ENABLED } from '../config';
import { friendlyError, passwordAuth, sendOtp, verifyOtp } from '../lib/api';
import { useApp } from '../state/AppContext';
import { PAD, colors, fonts, radius } from '../theme';
import { RootParams } from '../navigation/ref';

export const OTP_LENGTH = 6; // must match "Email OTP Length" in Supabase (Auth > Providers > Email)

export function Onboarding({ navigation }: NativeStackScreenProps<RootParams, 'Onboarding'>) {
  const { email, setEmail } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asOwner, setAsOwner] = useState(false);
  const [password, setPassword] = useState('');

  const submit = async () => {
    const e = email.trim().toLowerCase();
    // Students must use @nu.edu.pk. Hostel owners are approved separately, so only the
    // student domain is checked here and the server makes the final call.
    if (!e.includes('@')) {
      setError(asOwner ? 'Enter your email' : 'Enter your university email');
      return;
    }
    if (!asOwner && !e.toLowerCase().endsWith('@nu.edu.pk')) {
      setError('Use your @nu.edu.pk university email');
      return;
    }
    if (!EMAIL_CODES_ENABLED && password.length < 6) {
      setError('Choose a password of at least 6 characters');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (EMAIL_CODES_ENABLED) {
        await sendOtp(e, asOwner);
        setEmail(e);
        navigation.navigate('VerifyEmail');
      } else {
        // Signing in updates the session; App.tsx then switches to the right screens.
        await passwordAuth(e, password, asOwner);
        setEmail(e);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: PAD, paddingVertical: PAD }}
          keyboardShouldPersistTaps="handled"
        >
        <View style={{ alignItems: 'center', gap: 8, width: '100%' }}>
          <Logo />
          <Txt variant="title" style={{ textAlign: 'center' }}>Basera</Txt>
          <Txt variant="heading" style={{ textAlign: 'center' }}>Find a bed, not just a hostel</Txt>
          <Txt variant="body" style={{ textAlign: 'center' }}>See free beds, rent and facilities</Txt>
        </View>
        <View style={{ width: '100%', gap: 4 }}>
          <TextInput
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setError(null);
            }}
            placeholder={asOwner ? 'you@example.com' : '24p-0621@nu.edu.pk'}
            placeholderTextColor={colors.secondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="University email"
            style={{
              minHeight: 56,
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
          {!EMAIL_CODES_ENABLED && (
            <>
              <TextInput
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  setError(null);
                }}
                placeholder="Password"
                placeholderTextColor={colors.secondary}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={submit}
                accessibilityLabel="Password"
                style={{
                  minHeight: 56,
                  marginTop: 8,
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
              <Txt variant="caption" color={colors.secondary} style={{ marginTop: 4 }}>
                {asOwner
                  ? 'New here? Choose a password and your owner account is created.'
                  : 'New here? Choose a password and your account is created on first sign-in.'}
              </Txt>
            </>
          )}
          {error && (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Icon name="info" size={16} color={colors.amber} />
              <Txt variant="bodySm" style={{ flex: 1 }}>{error}</Txt>
            </View>
          )}
        </View>
        <Button
          label={busy ? (EMAIL_CODES_ENABLED ? 'Sending code…' : 'Signing in…') : asOwner ? 'Continue as hostel owner' : EMAIL_CODES_ENABLED ? 'Continue with university email' : 'Sign in / Sign up'}
          disabled={busy}
          onPress={submit}
          style={{ width: '100%' }}
        />
        <Button
          label={asOwner ? 'I’m a student' : 'I own a hostel'}
          variant="text"
          height={44}
          onPress={() => {
            setAsOwner((v) => !v);
            setError(null);
          }}
        />
        <Txt variant="caption" color={colors.secondary} style={{ textAlign: 'center' }}>
          {asOwner ? 'Owner accounts are approved by the Basera team' : 'FAST students only'}
        </Txt>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function VerifyEmail({ navigation }: NativeStackScreenProps<RootParams, 'VerifyEmail'>) {
  const { email, toast } = useApp();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<TextInput>(null);

  // On success the auth listener in AppContext picks up the session and the app moves on by itself.
  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(email, code);
    } catch (e) {
      setError('That code is not right or has expired.');
      console.warn(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      await sendOtp(email);
      toast('Code sent again');
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  return (
    <Screen>
      <Header title="Check your email" onBack={navigation.goBack} home={false} />
      <View style={{ flex: 1, paddingHorizontal: PAD, paddingTop: 16, gap: 16 }}>
        <Txt variant="body">{`We sent a ${OTP_LENGTH}-digit code to\n${email}`}</Txt>
        <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Verification code">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {Array.from({ length: OTP_LENGTH }, (_, i) => i).map((i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  marginHorizontal: 2,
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
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, OTP_LENGTH))}
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            autoFocus
            textContentType="oneTimeCode"
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
          />
        </Pressable>
        {error && (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="info" size={16} color={colors.amber} />
            <Txt variant="bodySm" style={{ flex: 1 }}>{error}</Txt>
          </View>
        )}
        <Button label="Resend code" variant="text" onPress={resend} />
      </View>
      <Footer>
        <Button label={busy ? 'Verifying…' : 'Verify'} disabled={code.length !== OTP_LENGTH || busy} onPress={verify} />
      </Footer>
    </Screen>
  );
}

// Not in the Figma file: asks for a name once after the first login (and when "Edit" is tapped).
export function Welcome({ navigation, route }: NativeStackScreenProps<RootParams, 'Welcome'>) {
  const { profile, saveProfile } = useApp();
  const editing = route.params?.editing ?? false;
  const [name, setName] = useState(profile?.full_name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveProfile({ full_name: name.trim() });
      if (editing) navigation.goBack();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Header title={editing ? 'Edit profile' : 'Welcome to Basera'} onBack={editing ? navigation.goBack : undefined} home={false} />
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: PAD, paddingTop: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Txt variant="body">{editing ? 'Update the name shown to hostel owners and your group.' : 'What should we call you? Hostel owners see this name on your requests.'}</Txt>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.secondary}
          autoCapitalize="words"
          maxLength={40}
          returnKeyType="go"
          onSubmitEditing={save}
          accessibilityLabel="Your name"
          style={{ minHeight: 56, borderRadius: radius.card, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.white, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 16, color: colors.ink }}
        />
        {error && <Txt variant="bodySm" color={colors.ink}>{error}</Txt>}
        </ScrollView>
        <Footer>
          <Button label={busy ? 'Saving…' : 'Continue'} disabled={name.trim().length < 2 || busy} onPress={save} />
        </Footer>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function FullScreenMessage({ title, body, action, onAction, busy, secondaryAction, onSecondary }: { title: string; body: string; action?: string; onAction?: () => void; busy?: boolean; secondaryAction?: string; onSecondary?: () => void }) {
  return (
    <Screen>
      <View style={{ flex: 1, padding: PAD, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        {busy && <ActivityIndicator color={colors.teal} />}
        <Txt variant="heading" style={{ textAlign: 'center' }}>{title}</Txt>
        <Txt variant="body" style={{ textAlign: 'center' }}>{body}</Txt>
        {action && onAction && <Button label={action} onPress={onAction} style={{ alignSelf: 'stretch' }} />}
        {secondaryAction && onSecondary && <Button label={secondaryAction} variant="secondary" onPress={onSecondary} style={{ alignSelf: 'stretch' }} />}
      </View>
    </Screen>
  );
}
