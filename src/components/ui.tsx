import React, { useEffect, useRef } from 'react';
import RNSlider from '@react-native-community/slider';
import {
  ActivityIndicator,
  Animated,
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
  loading,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
  width?: number;
  loading?: boolean;
}) {
  const isLoading = loading ?? /(…|\.\.\.)$/.test(label);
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
          minHeight: height,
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {isLoading && <ActivityIndicator size="small" color={fg} />}
        <Txt variant="action" color={fg}>
          {label}
        </Txt>
      </View>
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
      {/* One navigation affordance per screen: back when there is history, otherwise home. */}
      {onBack ? <IconButton icon="back" label="Back" onPress={onBack} /> : home ? <IconButton icon="home" label="Home" onPress={goHome} /> : null}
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
// Amber is reserved for time pressure (hold/expiry). Everything else uses teal or neutral.
export function Badge({ label, style, tone = 'amber' }: { label: string; style?: StyleProp<ViewStyle>; tone?: 'amber' | 'teal' | 'neutral' }) {
  const bg = tone === 'teal' ? colors.tint : tone === 'neutral' ? colors.divider : colors.amber;
  const fg = tone === 'teal' ? colors.teal : tone === 'neutral' ? colors.secondary : colors.ink;
  return (
    <View
      style={[
        { backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, alignSelf: 'flex-start' },
        style,
      ]}
    >
      <Txt variant="captionMedium" color={fg}>{label}</Txt>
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
        minHeight: 48,
        paddingVertical: 8,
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
        minHeight: 56,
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
              minHeight: 48,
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
// Native slider: smoother and more reliable than a hand-rolled gesture handler inside a ScrollView.
export function Slider({
  value,
  onChange,
  label,
  valueText,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  // What 0..1 means in real terms, for screen readers (e.g. "Rs 12,000 per bed").
  valueText?: string;
}) {
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <RNSlider
      style={{ height: 48, marginHorizontal: -2 }}
      minimumValue={0}
      maximumValue={1}
      value={v}
      onValueChange={onChange}
      minimumTrackTintColor={colors.teal}
      maximumTrackTintColor={colors.divider}
      thumbTintColor={colors.teal}
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100), text: valueText }}
    />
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
  badges,
}: {
  active: string;
  onNavigate: (k: string) => void;
  items?: NavItem[];
  badges?: Record<string, number>;
}) {
  return (
    <View style={{ height: 80, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8 }}>
      {items.map((t) => {
        const on = t.key === active;
        const c = on ? colors.teal : colors.secondary;
        const count = badges?.[t.key] ?? 0;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={count > 0 ? `${t.label}, ${count} waiting` : t.label}
            onPress={() => onNavigate(t.key)}
            style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4 }}
          >
            <View>
              <Icon name={t.icon} color={c} />
              {count > 0 && (
                <View style={{ position: 'absolute', top: -6, right: -12, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                  <Txt variant="captionMedium" color={colors.teal} style={{ fontSize: 11, lineHeight: 14 }}>{count > 9 ? '9+' : String(count)}</Txt>
                </View>
              )}
            </View>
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
