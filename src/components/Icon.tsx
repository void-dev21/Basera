import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

// NOTE: stand-ins drawn to match the Figma glyphs (outline, 2px stroke, teal).
// Figma's asset host was unreachable when this was generated; swap these for
// the exported SVGs (react-native-svg-transformer) if you need pixel parity.

export type IconName =
  | 'home' | 'search' | 'bookmark' | 'user' | 'users' | 'chevron' | 'back'
  | 'filter' | 'plus' | 'minus' | 'check' | 'image' | 'info'
  | 'heart' | 'star' | 'flag' | 'phone';

export function Icon({ name, size = 24, color = colors.teal }: { name: IconName; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  let body: React.ReactNode;
  switch (name) {
    case 'home':
      body = (<><Path d="M3 11.5L12 3.5l9 8" {...p} /><Path d="M5 10v10.5h14V10" {...p} /><Path d="M10 20.5v-6h4v6" {...p} /></>);
      break;
    case 'search':
      body = (<><Circle cx={11} cy={11} r={7} {...p} /><Path d="M16.5 16.5L21 21" {...p} /></>);
      break;
    case 'bookmark':
      body = <Path d="M6 3.5h12v17l-6-4.2-6 4.2z" {...p} />;
      break;
    case 'user':
      body = (<><Circle cx={12} cy={8} r={4} {...p} /><Path d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" {...p} /></>);
      break;
    case 'users':
      body = (<><Circle cx={9} cy={8} r={3.5} {...p} /><Path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" {...p} /><Circle cx={17} cy={9} r={2.5} {...p} /><Path d="M17 14c2.8 0 4.5 1.8 4.5 4.5" {...p} /></>);
      break;
    case 'chevron':
      body = <Path d="M9 6l6 6-6 6" {...p} />;
      break;
    case 'back':
      body = <Path d="M15 6l-6 6 6 6" {...p} />;
      break;
    case 'filter':
      body = <Path d="M4 5h16l-6 7.5V19l-4 2v-8.5z" {...p} />;
      break;
    case 'plus':
      body = <Path d="M12 5v14M5 12h14" {...p} />;
      break;
    case 'minus':
      body = <Path d="M5 12h14" {...p} />;
      break;
    case 'check':
      body = <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />;
      break;
    case 'image':
      body = (<><Rect x={3} y={4} width={18} height={16} rx={2} {...p} /><Circle cx={9} cy={10} r={1.5} {...p} /><Path d="M3 17l5-5 4 4 3-3 6 5" {...p} /></>);
      break;
    case 'info':
      body = (<><Circle cx={12} cy={12} r={9} {...p} /><Path d="M12 11v6" {...p} /><Circle cx={12} cy={7.6} r={0.6} fill={color} stroke={color} strokeWidth={1} /></>);
      break;
    case 'heart':
      body = <Path d="M12 20.2l-1.3-1.2C6 14.7 3.5 12.4 3.5 9.4 3.5 7 5.4 5 7.8 5c1.4 0 2.7.7 3.5 1.8l.7.9.7-.9A4.4 4.4 0 0 1 16.2 5c2.4 0 4.3 2 4.3 4.4 0 3-2.5 5.3-7.2 9.6z" {...p} />;
      break;
    case 'star':
      body = <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" {...p} />;
      break;
    case 'flag':
      body = (<><Path d="M5 21V4" {...p} /><Path d="M5 4h11l-1.8 4.5L16 13H5" {...p} /></>);
      break;
    case 'phone':
      body = <Path d="M7 3.5h2l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v2A2.5 2.5 0 0 1 16 19C9.9 18.3 5.7 14.1 5 8a2.5 2.5 0 0 1 2-4.5z" {...p} />;
      break;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G>{body}</G>
    </Svg>
  );
}

export function Logo({ size = 104 }: { size?: number }) {
  const c = colors.teal;
  return (
    <Svg width={size} height={size} viewBox="0 0 104 104">
      <Path d="M14 46L52 12l38 34v46H14z" stroke={c} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" fill="none" />
      <Rect x={26} y={52} width={6} height={26} rx={2} fill={c} />
      <Rect x={26} y={66} width={52} height={7} rx={2} fill={c} />
      <Rect x={44} y={52} width={34} height={14} rx={4} fill={c} />
      <Rect x={72} y={66} width={6} height={12} rx={2} fill={c} />
    </Svg>
  );
}

export function SuccessTick({ size = 112 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 112 112">
      <Circle cx={56} cy={56} r={52} fill={colors.teal} />
      <Path d="M32 58l16 16 32-34" stroke={colors.white} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function ErrorAlert({ size = 88 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 88 88">
      <Circle cx={44} cy={44} r={40} fill={colors.amber} />
      <Path d="M44 24v26" stroke={colors.ink} strokeWidth={7} strokeLinecap="round" />
      <Circle cx={44} cy={62} r={4.5} fill={colors.ink} />
    </Svg>
  );
}

export function EmptyArt() {
  return (
    <Svg width={128} height={72} viewBox="0 0 128 72">
      <Circle cx={30} cy={30} r={20} stroke={colors.teal} strokeWidth={5} fill="none" />
      <Path d="M45 45l18 18" stroke={colors.teal} strokeWidth={5} strokeLinecap="round" />
      <Rect x={76} y={16} width={48} height={44} rx={4} stroke={colors.secondary} strokeWidth={4} fill="none" />
      <Path d="M76 28h48M92 16v12" stroke={colors.secondary} strokeWidth={4} />
    </Svg>
  );
}
