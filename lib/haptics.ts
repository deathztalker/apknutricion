import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export const HapticStyle = Haptics.ImpactFeedbackStyle;
export const HapticType = Haptics.NotificationFeedbackType;

export async function safeImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Medium
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Ignore on devices/emulators without haptic hardware
  }
}

export async function safeSelection(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore on devices/emulators without haptic hardware
  }
}

export async function safeNotification(
  type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(type);
  } catch {
    // Ignore on devices/emulators without haptic hardware
  }
}
