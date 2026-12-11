import * as Haptics from 'expo-haptics';

// Light haptic feedback. Every call swallows errors (web, devices without a motor, vibration off).
export const tap = () => void Haptics.selectionAsync().catch(() => undefined);
export const good = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
export const bad = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
