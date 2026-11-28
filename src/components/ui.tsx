import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleProp,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, IconName } from './Icon';
import { PAD, colors, radius, type } from '../theme';
import { goHome } from '../navigation/ref';

/* ---------- Text ---------- */
export function Txt({
  variant = 'body',
  color = colors.ink,
  style,
  ...rest
}: TextProps & { variant?: keyof typeof type; color?: string }) {
  return <Text {...rest} style={[type[variant], { color }, style]} />;
}

/* ---------- Button ---------- */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
  height = 56,
  width,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
  width?: number;
}) {
  const bg = disabled ? colors.divider : variant === 'primary' ? colors.teal : variant === 'secondary' ? colors.white : 'transparent';
  const fg = disabled ? colors.secondary : variant === 'primary' ? colors.white : colors.teal;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height,
          width,
          borderRadius: radius.pill,
          backgroundColor: bg,
          borderWidth: variant === 'secondary' && !disabled ? 1 : 0,
          borderColor: colors.teal,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Txt variant="action" color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

/* ---------- Screen scaffolding ---------- */
export function Screen({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      {children}
    </SafeAreaView>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  bg,
  round,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  onPress?: () => void;
  label: string;
  bg?: string;
  round?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 48,
        height: 48,
        borderRadius: round ? 24 : radius.card,
        backgroundColor: bg ?? 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

export function Header({
  title,
  onBack,
  right,
  home = true,
}: {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  home?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 8, paddingHorizontal: PAD }}>
      {home && <IconButton icon="home" label="Home" onPress={goHome} />}
      {onBack && <IconButton icon="back" label="Back" onPress={onBack} />}
      <View style={{ flex: 1 }}>
        {title ? <Txt variant="heading">{title}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

export function Footer({ children }: { children: React.ReactNode }) {
  return <View style={{ paddingHorizontal: PAD, paddingBottom: PAD, gap: 8 }}>{children}</View>;
}

export const Card = ({
  children,
  style,
  onPress,
  borderColor = colors.divider,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  borderColor?: string;
}) => {
  const base: ViewStyle = {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor,
    borderRadius: radius.card,
    padding: 16,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, style, { opacity: pressed ? 0.9 : 1 }]}>
      {children}
    </Pressable>
  );
};

/* ---------- Badge / Chip / Segmented ---------- */
export function Badge({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        { backgroundColor: colors.amber, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, alignSelf: 'flex-start' },
        style,
      ]}
    >
      <Txt variant="captionMedium">{label}</Txt>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  withCheck = true,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  withCheck?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        flex: 1,
        height: 48,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? colors.teal : colors.divider,
        backgroundColor: selected ? colors.teal : colors.white,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      }}
    >
      <Txt variant="label" color={selected ? colors.white : colors.ink}>
        {label}
      </Txt>
      {selected && withCheck && <Icon name="check" size={16} color={colors.white} />}
    </Pressable>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View
      style={{
        width: 216,
        height: 48,
        borderRadius: radius.pill,
        backgroundColor: colors.divider,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 4,
        gap: 8,
      }}
    >
      {options.map((o) => {
        const sel = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            onPress={() => onChange(o)}
            style={{
              flex: 1,
              height: 40,
              borderRadius: radius.pill,
              backgroundColor: sel ? colors.teal : colors.divider,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt variant="label" color={sel ? colors.white : colors.ink}>
              {o}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Slider (value 0..1) ---------- */
export function Slider({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const [width, setWidth] = useState(0);
  const trackRef = useRef<View>(null);
  const left = useRef(0);
  const widthRef = useRef(0);
  const cb = useRef(onChange);
  cb.current = onChange;

  const setFrom = (e: GestureResponderEvent) => {
    if (!widthRef.current) return;
    const v = (e.nativeEvent.pageX - left.current) / widthRef.current;
    cb.current(Math.min(1, Math.max(0, v)));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        trackRef.current?.measureInWindow((x) => {
          left.current = x;
          setFrom(e);
        });
      },
      onPanResponderMove: setFrom,
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    widthRef.current = e.nativeEvent.layout.width;
    setWidth(e.nativeEvent.layout.width);
  };
  const x = value * width;
  return (
    <View
      ref={trackRef}
      onLayout={onLayout}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(Math.min(1, Math.max(0, value + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))))
      }
      style={{ height: 24, justifyContent: 'center' }}
      {...pan.panHandlers}
    >
      <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.divider }} />
      <View style={{ position: 'absolute', left: 0, width: x, height: 4, borderRadius: 2, backgroundColor: colors.teal }} />
      <View
        style={{
          position: 'absolute',
          left: Math.max(0, x - 10),
          top: 2,
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: colors.white,
          borderWidth: 2,
          borderColor: colors.teal,
        }}
      />
    </View>
  );
}

/* ---------- Bottom nav ---------- */
export type NavItem = { key: string; label: string; icon: IconName };

const studentTabs: NavItem[] = [
  { key: 'Home', label: 'Home', icon: 'home' },
  { key: 'Search', label: 'Search', icon: 'search' },
  { key: 'Holds', label: 'Holds', icon: 'bookmark' },
  { key: 'Profile', label: 'Profile', icon: 'user' },
];

export const ownerTabs: NavItem[] = [
  { key: 'OwnerRequests', label: 'Requests', icon: 'bookmark' },
  { key: 'OwnerRooms', label: 'Rooms', icon: 'home' },
  { key: 'Settings', label: 'Settings', icon: 'user' },
];

export function BottomNav({
  active,
  onNavigate,
  items = studentTabs,
}: {
  active: string;
  onNavigate: (k: string) => void;
  items?: NavItem[];
}) {
  return (
    <View style={{ height: 80, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8 }}>
      {items.map((t) => {
        const on = t.key === active;
        const c = on ? colors.teal : colors.secondary;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onNavigate(t.key)}
            style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            <Icon name={t.icon} color={c} />
            <Txt variant={on ? 'captionMedium' : 'caption'} color={c}>
              {t.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Loading skeleton ---------- */
export function Skeleton() {
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [o]);
  return (
    <Animated.View style={{ opacity: o, gap: 16 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ height: 96, borderRadius: radius.card, backgroundColor: colors.divider }} />
      ))}
    </Animated.View>
  );
}

export const textStyle = (s: TextStyle) => s;
