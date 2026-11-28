import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Button, Txt } from '../components/ui';
import { Hold, SearchParams, defaultSearch, seedHolds } from '../data';
import { goHome } from '../navigation/ref';
import { colors, radius } from '../theme';

type Ctx = {
  email: string;
  setEmail: (e: string) => void;
  search: SearchParams;
  setSearch: (p: Partial<SearchParams>) => void;
  invited: string[];
  invite: (name: string) => void;
  resetInvites: () => void;
  holds: Hold[];
  addHold: (h: Hold) => void;
  updateHold: (id: string, patch: Partial<Hold>) => void;
  requestRelease: (id: string) => void;
  alerts: string[];
  addAlert: (a: string) => void;
  toast: (msg: string) => void;
  now: number;
};

const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [email, setEmail] = useState('');
  const [search, setSearchState] = useState<SearchParams>(defaultSearch);
  const [invited, setInvited] = useState<string[]>([]);
  const [holds, setHolds] = useState<Hold[]>(seedHolds);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [releasing, setReleasing] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const setSearch = useCallback((p: Partial<SearchParams>) => setSearchState((s) => ({ ...s, ...p })), []);
  const invite = useCallback((n: string) => setInvited((l) => (l.includes(n) ? l : [...l, n])), []);
  const resetInvites = useCallback(() => setInvited([]), []);
  const addHold = useCallback((h: Hold) => setHolds((l) => [h, ...l]), []);
  const updateHold = useCallback((id: string, patch: Partial<Hold>) => setHolds((l) => l.map((h) => (h.id === id ? { ...h, ...patch } : h))), []);
  const addAlert = useCallback((a: string) => setAlerts((l) => [a, ...l]), []);
  const toast = useCallback((m: string) => setMessage(m), []);

  const confirmRelease = () => {
    setHolds((l) => l.filter((h) => h.id !== releasing));
    setReleasing(null);
    goHome();
    setMessage('Beds released');
  };

  const value = useMemo(
    () => ({ email, setEmail, search, setSearch, invited, invite, resetInvites, holds, addHold, updateHold, requestRelease: setReleasing, alerts, addAlert, toast, now }),
    [email, search, setSearch, invited, invite, resetInvites, holds, addHold, updateHold, alerts, addAlert, toast, now],
  );

  return (
    <AppCtx.Provider value={value}>
      {children}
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
    }, 2400);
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
          height: 56,
          borderRadius: radius.card,
          backgroundColor: colors.tint,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 16,
        }}
      >
        <Icon name="check" />
        <Txt variant="label">{shown}</Txt>
      </View>
    </Animated.View>
  );
}
