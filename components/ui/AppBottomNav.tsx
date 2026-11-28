import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS, FONTS } from '../../constants/theme';
import { safeSelection } from '../../lib/haptics';

export type BottomNavTab = 'dashboard' | 'calculator' | 'tables' | 'ai-chat';

interface AppBottomNavProps {
  active: BottomNavTab;
}

const NAV_ITEMS: Array<{
  key: BottomNavTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  accent: string;
}> = [
  {
    key: 'dashboard',
    label: 'PACIENTES',
    icon: 'people',
    route: '/(app)/dashboard',
    accent: COLORS.crimson,
  },
  {
    key: 'calculator',
    label: 'EVALUAR',
    icon: 'calculator',
    route: '/(app)/calculator',
    accent: COLORS.neon,
  },
  {
    key: 'tables',
    label: 'BIBLIOTECA',
    icon: 'book',
    route: '/(app)/calculator?tab=tables',
    accent: COLORS.gold,
  },
  {
    key: 'ai-chat',
    label: 'NUTRIBOT',
    icon: 'hardware-chip',
    route: '/(app)/ai-chat',
    accent: COLORS.purple,
  },
];

export function AppBottomNav({ active }: AppBottomNavProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      style={[
        styles.navBar,
        {
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {NAV_ITEMS.map((item) => {
        const isActive = active === item.key;
        const color = isActive ? item.accent : COLORS.muted;
        return (
          <TouchableOpacity
            key={item.key}
            style={[
              styles.navItem,
              isActive && {
                borderTopColor: item.accent,
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
              },
            ]}
            onPress={() => {
              if (isActive) return;
              void safeSelection();
              router.replace(item.route as any);
            }}
            activeOpacity={0.75}
          >
            <Ionicons name={item.icon} size={20} color={color} />
            <Text style={[styles.navText, { color }]} numberOfLines={1}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(8, 10, 16, 0.97)',
    borderTopWidth: 1.5,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderTopWidth: 2,
    borderTopColor: 'transparent',
    borderRadius: 6,
    gap: 3,
  },
  navText: {
    fontSize: 9,
    fontWeight: '900',
    fontFamily: FONTS.space,
    letterSpacing: 0.5,
  },
});
