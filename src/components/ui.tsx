import React, { useEffect, useRef, useState } from 'react';
import RNSlider from '@react-native-community/slider';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, IconName } from './Icon';
import { PAD, colors, fonts, pill, radius, raised, shadow, sunken, type } from '../theme';
import { goHome } from '../navigation/ref';
import { tap } from '../lib/feel';

/* ---------- Text ---------- */
export function Txt({
  variant = 'body',
  color = colors.ink,
  style,
  ...rest
}: TextProps & { variant?: keyof typeof type; color?: string }) {
  return <Text {...rest} style={[type[variant], { color }, style]} />;
}

/* ---------- Motion primitives ---------- */
const APressable = Animated.createAnimatedComponent(Pressable);

// Spring press feedback: sinks on touch, springs back with a little overshoot.
function usePress(to = 0.97) {
  const scale = useRef(new Animated.Value(1)).current;
  const [down, setDown] = useState(false);
  return {
    scale,
    down,
    onPressIn: () => {
      setDown(true);
      Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 60, bounciness: 0 }).start();
    },
    onPressOut: () => {
      setDown(false);
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 9 }).start();
    },
  };
}

// Items that mount in the same moment (one screen opening) enter one after another, 55 ms apart.
let lastMount = 0;
let mountSeq = 0;
function nextDelay() {
  const t = Date.now();
  if (t - lastMount > 250) mountSeq = 0;
  lastMount = t;
  return Math.min(mountSeq++, 8) * 55;
}

// Fade + rise on mount. Returns an animated style to merge into any Animated element.
function useEnter(enabled = true) {
  const v = useRef(new Animated.Value(enabled ? 0 : 1)).current;
  useEffect(() => {
    if (!enabled) return;
    const a = Animated.timing(v, { toValue: 1, duration: 420, delay: nextDelay(), easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, enabled]);
  return {
    opacity: v,
    translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
  };
}

// Wrap any block to give it the staggered entrance.
export function Enter({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const e = useEnter();
  return <Animated.View style={[style, { opacity: e.opacity, transform: [{ translateY: e.translateY }] }]}>{children}</Animated.View>;
}

// Scale-and-fade pop for illustrations (logo, success tick, empty state).
export function Pop({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 9, bounciness: 10, delay: 80 } as Animated.SpringAnimationConfig).start();
  }, [v]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/* ---------- Button ---------- */
// primary: teal, lifted. secondary: soft teal. text: flat. Pressing sinks the button slightly.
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
  const bg = disabled ? colors.sunken : variant === 'primary' ? colors.teal : variant === 'secondary' ? colors.tint : 'transparent';
  const fg = disabled ? colors.secondary : variant === 'primary' ? colors.white : colors.teal;
  const p = usePress(0.97);
  return (
    <APressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={p.onPressIn}
      onPressOut={p.onPressOut}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[
        {
          minHeight: Math.max(48, height),
          width,
          borderRadius: radius.pill,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
        },
        !disabled && variant === 'primary' ? (p.down ? shadow.press : shadow.lift) : null,
        !disabled && variant === 'secondary' && !p.down ? shadow.soft : null,
        style,
        { transform: [{ scale: p.scale }] },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {isLoading && <ActivityIndicator size="small" color={fg} />}
        <Txt variant="action" color={fg}>
          {label}
        </Txt>
      </View>
    </APressable>
  );
}

/* ---------- Input (recessed field with focus / error states) ---------- */
export const Input = React.forwardRef<TextInput, TextInputProps & { error?: boolean }>(function Input(
  { error, multiline, style, onFocus, onBlur, editable = true, ...rest },
  ref,
) {
  const [focus, setFocus] = React.useState(false);
  return (
    <TextInput
      ref={ref}
      multiline={multiline}
      editable={editable}
      placeholderTextColor={colors.secondary}
      onFocus={(e) => {
        setFocus(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        onBlur?.(e);
      }}
      style={[
        sunken,
        {
          minHeight: multiline ? 104 : 56,
          borderRadius: radius.card,
          paddingHorizontal: 16,
          paddingVertical: multiline ? 14 : 12,
          fontFamily: fonts.regular,
          fontSize: 16,
          color: colors.ink,
          textAlignVertical: multiline ? 'top' : 'center',
          opacity: editable ? 1 : 0.6,
        },
        focus && { borderColor: colors.teal, borderTopColor: colors.teal, backgroundColor: colors.white },
        error && { borderColor: colors.amber, borderTopColor: colors.amber },
        style,
      ]}
      {...rest}
    />
  );
});

/* ---------- Dialog (centered modal used for confirmations and short forms) ---------- */
export function Dialog({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) {
      v.setValue(0);
      return;
    }
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
  }, [visible, v]);
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Close dialog"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: 'rgba(30,42,40,0.4)', alignItems: 'center', justifyContent: 'center', padding: PAD }}
      >
        <Animated.View
          style={{ width: '100%', maxWidth: 360, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}
        >
          <Pressable accessibilityViewIsModal style={[{ backgroundColor: colors.bg, borderRadius: 24, padding: PAD, gap: 16 }, shadow.lift]}>
            {children}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

/* ---------- Avatar (initials in a soft teal disc) ---------- */
export function Avatar({ name, size = 56 }: { name?: string | null; size?: number }) {
  const initials = (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <View
      accessibilityLabel={name ? `${name}'s avatar` : 'Avatar'}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }, shadow.soft]}
    >
      {initials ? <Txt variant={size >= 56 ? 'heading' : 'label'} color={colors.teal}>{initials}</Txt> : <Icon name="user" color={colors.teal} />}
    </View>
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
  const p = usePress(0.92);
  return (
    <APressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={p.onPressIn}
      onPressOut={p.onPressOut}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[
        {
          width: 48,
          height: 48,
          borderRadius: round ? 24 : radius.card,
          alignItems: 'center',
          justifyContent: 'center',
          ...(bg ? { backgroundColor: bg } : raised),
        },
        { transform: [{ scale: p.scale }] },
      ]}
    >
      <Icon name={icon} />
    </APressable>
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

// Raised white surface. Pass borderColor only to call attention to one card (e.g. the best match).
// Cards fade and rise in when they mount (staggered when several appear together); enter={false} turns it off.
export const Card = ({
  children,
  style,
  onPress,
  borderColor,
  enter = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  borderColor?: string;
  enter?: boolean;
}) => {
  const highlighted = !!borderColor && borderColor !== colors.divider;
  const e = useEnter(enter);
  const p = usePress(0.985);
  const base: ViewStyle = {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 16,
    ...shadow.soft,
    ...(highlighted ? { borderWidth: 1.5, borderColor } : null),
  };
  if (!onPress) {
    return <Animated.View style={[base, style, { opacity: e.opacity, transform: [{ translateY: e.translateY }] }]}>{children}</Animated.View>;
  }
  return (
    <APressable
      accessibilityRole="button"
      onPressIn={p.onPressIn}
      onPressOut={p.onPressOut}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[base, style, p.down ? shadow.press : null, { opacity: e.opacity, transform: [{ translateY: e.translateY }, { scale: p.scale }] }]}
    >
      {children}
    </APressable>
  );
};

/* ---------- Badge / Chip / Segmented ---------- */
// Amber is reserved for time pressure (hold/expiry). Everything else uses teal or neutral.
export function Badge({ label, style, tone = 'amber' }: { label: string; style?: StyleProp<ViewStyle>; tone?: 'amber' | 'teal' | 'neutral' }) {
  const bg = tone === 'teal' ? colors.tint : tone === 'neutral' ? colors.sunken : colors.amber;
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
  const p = usePress(0.96);
  return (
    <APressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPressIn={p.onPressIn}
      onPressOut={p.onPressOut}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[
        {
          flex: 1,
          minHeight: 48,
          paddingVertical: 8,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        pill(selected),
        { transform: [{ scale: p.scale }] },
      ]}
    >
      <Txt variant="label" color={selected ? colors.white : colors.ink}>
        {label}
      </Txt>
      {selected && withCheck && <Icon name="check" size={16} color={colors.white} />}
    </APressable>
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
  const idx = Math.max(0, options.indexOf(value));
  const x = useRef(new Animated.Value(idx)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    Animated.spring(x, { toValue: idx, useNativeDriver: true, speed: 18, bounciness: 7 }).start();
  }, [idx, x]);
  const segW = w ? (w - 8 - 4 * (options.length - 1)) / options.length : 0;
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ width: 216, minHeight: 56, borderRadius: radius.pill, backgroundColor: colors.sunken, flexDirection: 'row', alignItems: 'center', padding: 4, gap: 4 }}
    >
      {segW > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', left: 4, top: 4, width: segW, height: 48, borderRadius: radius.pill, backgroundColor: colors.teal },
            shadow.soft,
            { transform: [{ translateX: x.interpolate({ inputRange: options.map((_, i) => i), outputRange: options.map((_, i) => i * (segW + 4)) }) }] },
          ]}
        />
      )}
      {options.map((o) => {
        const sel = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            onPress={() => {
              if (!sel) tap();
              onChange(o);
            }}
            style={{ flex: 1, minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}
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
      maximumTrackTintColor={colors.sunkenEdge}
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

function NavTab({ item, on, count, onPress }: { item: NavItem; on: boolean; count: number; onPress: () => void }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  const p = usePress(0.92);
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 16, bounciness: 8 }).start();
  }, [on, v]);
  const c = on ? colors.teal : colors.secondary;
  return (
    <APressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={count > 0 ? `${item.label}, ${count} waiting` : item.label}
      onPressIn={p.onPressIn}
      onPressOut={p.onPressOut}
      onPress={() => {
        if (!on) tap();
        onPress();
      }}
      style={[{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 2 }, { transform: [{ scale: p.scale }] }]}
    >
      <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{ position: 'absolute', width: 56, height: 32, borderRadius: 16, backgroundColor: colors.tint, opacity: v, transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}
        />
        <Icon name={item.icon} color={c} />
        {count > 0 && (
          <View style={{ position: 'absolute', top: -4, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
            <Txt variant="captionMedium" color={colors.white} style={{ fontSize: 12, lineHeight: 16 }}>{count > 9 ? '9+' : String(count)}</Txt>
          </View>
        )}
      </View>
      <Txt variant={on ? 'captionMedium' : 'caption'} color={c}>
        {item.label}
      </Txt>
    </APressable>
  );
}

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
    <View
      style={[
        { height: 80, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
        shadow.up,
      ]}
    >
      {items.map((t) => (
        <NavTab key={t.key} item={t} on={t.key === active} count={badges?.[t.key] ?? 0} onPress={() => onNavigate(t.key)} />
      ))}
    </View>
  );
}

/* ---------- Loading skeleton ---------- */
export function Skeleton() {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [x]);
  return (
    <View style={{ gap: 16 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ height: 96, borderRadius: radius.card, backgroundColor: colors.sunken, overflow: 'hidden' }}>
          {/* a soft light band sweeps across each block */}
          <Animated.View
            style={{ position: 'absolute', top: 0, bottom: 0, width: 120, backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-140, 420] }) }, { skewX: '-18deg' }] }}
          />
        </View>
      ))}
    </View>
  );
}

/* ---------- Empty note (short inline empty state) ---------- */
export function EmptyNote({ text }: { text: string }) {
  return (
    <View style={[sunken, { borderRadius: radius.card, padding: 16 }]}>
      <Txt variant="bodySm" color={colors.secondary} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

export const textStyle = (s: TextStyle) => s;
