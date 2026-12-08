import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { Icon } from '../components/Icon';
import { Button, Txt } from '../components/ui';
import { Hold, SearchParams, defaultSearch } from '../data';
import { SLOW_AFTER_MS, useNetwork } from '../lib/network';
import * as api from '../lib/api';
import { Notif, Profile } from '../lib/api';
import { registerForPush } from '../lib/push';
import { isConfigured, supabase } from '../lib/supabase';
import { goHome } from '../navigation/ref';
import { colors, radius } from '../theme';

type Ctx = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  loadError: string | null;
  email: string;
  setEmail: (e: string) => void;
  search: SearchParams;
  setSearch: (p: Partial<SearchParams>) => void;
  groupNames: string[];
  setGroupNames: React.Dispatch<React.SetStateAction<string[]>>;
  group: { id: string; code: string } | null;
  setGroup: (g: { id: string; code: string } | null) => void;
  favourites: string[];
  toggleFavourite: (hostelId: string) => Promise<void>;
  holds: Hold[];
  reviewedHostels: string[];
  ownerPending: number;
  notifications: Notif[];
  refresh: () => Promise<void>;
  saveProfile: (patch: Parameters<typeof api.updateProfile>[1]) => Promise<void>;
  requestRelease: (id: string) => void;
  toast: (msg: string) => void;
  now: number;
};

const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

const GROUP_KEY = 'basera.group';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!isConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [search, setSearchState] = useState<SearchParams>(defaultSearch);
  const [groupNames, setGroupNames] = useState<string[]>([]);
  const [group, setGroupState] = useState<{ id: string; code: string } | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [holds, setHolds] = useState<Hold[]>([]);
  const [reviewedHostels, setReviewedHostels] = useState<string[]>([]);
  const [ownerPending, setOwnerPending] = useState(0);
  const [notifications, setNotifications] = useState<Notif[]>([]);
  const [releasing, setReleasing] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState<string | null>(null);
  const uid = session?.user.id;

  // --- session
  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) {
        setProfile(null);
        setHolds([]);
        setNotifications([]);
        setFavourites([]);
        setReviewedHostels([]);
        setOwnerPending(0);
        setGroupState(null);
        AsyncStorage.removeItem(GROUP_KEY).catch(() => undefined);
        setReady(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // A group code survives closing the app, so "Skip for now" is not a dead end.
  useEffect(() => {
    AsyncStorage.getItem(GROUP_KEY)
      .then((v) => {
        if (!v) return;
        const g = JSON.parse(v) as { id?: string; code?: string };
        if (g.id && g.code) setGroupState({ id: g.id, code: g.code });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const refresh = useCallback(async () => {
    if (!uid) return;
    try {
      const p = await api.fetchProfile(uid);
      setProfile(p);
      setLoadError(null);
      if (p.role === 'student') {
        const [h, n, f, rv] = await Promise.all([
          api.fetchMyHolds(uid),
          api.fetchNotifications(uid),
          api.fetchFavourites(uid),
          api.fetchMyReviewedHostels(uid),
        ]);
        setHolds(h);
        setNotifications(n);
        setFavourites(f);
        setReviewedHostels(rv);
      } else {
        const [n, reqs] = await Promise.all([api.fetchNotifications(uid), api.fetchOwnerRequests()]);
        setNotifications(n);
        setOwnerPending(reqs.filter((r) => r.status === 'requested').length);
      }
    } catch (e) {
      console.warn('refresh failed', e);
      setLoadError(api.friendlyError(e));
    } finally {
      setReady(true);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    refresh();
    registerForPush(uid);
    // Live updates: owner accepts/declines, hold changes, new notifications.
    const ch = supabase
      .channel(`basera-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'holds' }, () => refresh())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, (payload) => {
        setMessage((payload.new as { title?: string }).title ?? 'New notification');
        refresh();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [uid, refresh]);

  const setSearch = useCallback((p: Partial<SearchParams>) => setSearchState((s) => ({ ...s, ...p })), []);
  const toast = useCallback((m: string) => setMessage(m), []);
  const setGroup = useCallback((g: { id: string; code: string } | null) => {
    setGroupState(g);
    const write = g ? AsyncStorage.setItem(GROUP_KEY, JSON.stringify(g)) : AsyncStorage.removeItem(GROUP_KEY);
    write.catch(() => undefined);
  }, []);

  const saveProfile: Ctx['saveProfile'] = useCallback(
    async (patch) => {
      if (!uid) return;
      await api.updateProfile(uid, patch);
      setProfile((p) => (p ? ({ ...p, ...patch } as Profile) : p));
    },
    [uid],
  );

  const toggleFavourite: Ctx['toggleFavourite'] = useCallback(
    async (hostelId) => {
      if (!uid) return;
      const on = !favourites.includes(hostelId);
      setFavourites((v) => (on ? [...v, hostelId] : v.filter((x) => x !== hostelId)));
      try {
        await api.setFavourite(uid, hostelId, on);
      } catch (e) {
        setFavourites((v) => (on ? v.filter((x) => x !== hostelId) : [...v, hostelId]));
        setMessage(api.friendlyError(e));
      }
    },
    [uid, favourites],
  );

  const confirmRelease = async () => {
    const id = releasing;
    setReleasing(null);
    if (!id) return;
    try {
      await api.releaseHold(id);
      await refresh();
      goHome();
      setMessage('Beds released');
    } catch (e) {
      setMessage(api.friendlyError(e));
    }
  };

  const value = useMemo(
    () => ({ ready, session, profile, loadError, email, setEmail, search, setSearch, groupNames, setGroupNames, group, setGroup, favourites, toggleFavourite, holds, reviewedHostels, ownerPending, notifications, refresh, saveProfile, requestRelease: setReleasing, toast, now }),
    [ready, session, profile, loadError, email, search, setSearch, groupNames, group, setGroup, favourites, toggleFavourite, holds, reviewedHostels, ownerPending, notifications, refresh, saveProfile, toast, now],
  );

  return (
    <AppCtx.Provider value={value}>
      {children}
      <NetworkBanner />
      <ToastHost message={message} onDone={() => setMessage(null)} />
      <Modal transparent visible={releasing !== null} animationType="fade" onRequestClose={() => setReleasing(null)}>
        <Pressable
          onPress={() => setReleasing(null)}
          style={{ flex: 1, backgroundColor: 'rgba(30,42,40,0.4)', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <Pressable
            accessibilityViewIsModal
            style={{ width: '100%', maxWidth: 342, backgroundColor: colors.white, borderRadius: radius.card, padding: 24, gap: 16 }}
          >
            <Txt variant="heading">Release beds?</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Cancel" variant="secondary" onPress={() => setReleasing(null)} style={{ flex: 1 }} />
              <Button label="Release" onPress={confirmRelease} style={{ flex: 1 }} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </AppCtx.Provider>
  );
}

// Slide-down notification (design: notification/slide-down, tint bg, check icon).
function ToastHost({ message, onDone }: { message: string | null; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-80)).current;
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    setShown(message);
    Animated.timing(y, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(y, { toValue: -80, duration: 220, useNativeDriver: true }).start(() => {
        setShown(null);
        onDone();
      });
    }, 2800);
    return () => clearTimeout(t);
  }, [message]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!shown) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: insets.top + 8, left: 24, right: 24, transform: [{ translateY: y }] }}
    >
      <View
        style={{
          minHeight: 56,
          borderRadius: radius.card,
          backgroundColor: colors.tint,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 8,
        }}
      >
        <Icon name="check" />
        <Txt variant="label" style={{ flex: 1 }}>{shown}</Txt>
      </View>
    </Animated.View>
  );
}

// Thin progress bar while requests run, plus a notice when the connection is slow or down.
function NetworkBanner() {
  const { pending, offline, oldestStart } = useNetwork();
  const insets = useSafeAreaInsets();
  const [, tick] = useState(0);
  const x = useRef(new Animated.Value(0)).current;

  // Re-render while something is pending so "slow" can appear after SLOW_AFTER_MS.
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [pending]);

  useEffect(() => {
    if (!pending) return;
    x.setValue(0);
    const a = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1100, useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [pending, x]);

  const waited = pending && oldestStart ? Date.now() - oldestStart : 0;
  const slow = waited > SLOW_AFTER_MS;
  const text = offline ? 'No internet connection. Retrying when you try again.' : slow ? 'Slow connection. Still working, please wait…' : null;
  const showBar = pending > 0 && waited > 400;

  return (
    <>
      {showBar && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, backgroundColor: colors.divider, overflow: 'hidden' }}>
          <Animated.View
            style={{
              width: '40%',
              height: 3,
              backgroundColor: colors.teal,
              transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-160, 420] }) }],
            }}
          />
        </View>
      )}
      {text && (
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{ position: 'absolute', left: 24, right: 24, bottom: insets.bottom + 96, alignItems: 'center' }}
        >
          <View style={{ backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 }}>
            <Txt variant="bodySm" color={colors.white} style={{ textAlign: 'center' }}>{text}</Txt>
          </View>
        </View>
      )}
    </>
  );
}
