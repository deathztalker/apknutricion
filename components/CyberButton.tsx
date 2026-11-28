import React, { useRef, useEffect } from 'react';
import { TouchableOpacity, Text, StyleSheet, Animated, Easing, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONTS } from '../constants/theme';
import { safeImpact, HapticStyle } from '../lib/haptics';

interface CyberButtonProps {
  title: string;
  onPress: () => void;
  color?: string;
  icon?: React.ReactNode;
  style?: any;
}

export default function CyberButton({
  title,
  onPress,
  color = COLORS.neon,
  icon,
  style,
}: CyberButtonProps) {
  const pulseAnim = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.65,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      pulseAnim.stopAnimation();
    };
  }, []);

  const handlePress = () => {
    safeImpact(HapticStyle.Medium);
    onPress();
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.75} style={[styles.container, style]}>
      <Animated.View style={[styles.glow, { borderColor: color, opacity: pulseAnim }]}>
        <LinearGradient
          colors={[`${color}22`, `${color}08`, 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <View style={styles.content}>
        {icon && <View style={styles.iconContainer}>{icon}</View>}
        <Text style={[styles.title, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
          {title}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
  },
  glow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderWidth: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  iconContainer: {
    marginRight: 2,
  },
  title: {
    fontFamily: FONTS.horror,
    fontSize: 19,
    letterSpacing: 1.8,
    flexShrink: 1,
  },
});
