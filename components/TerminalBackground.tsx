import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Dimensions, Animated, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';

const { height, width } = Dimensions.get('window');
const PARTICLE_COUNT = 10;
const ICONS = ['💀', '🎸', '🎃', '🦇', '🍏', '⚡'];

export default function TerminalBackground({ children }: { children: React.ReactNode }) {
  const pulseAnim = useRef(new Animated.Value(0.1)).current;

  const particles = useRef(
    Array.from({ length: PARTICLE_COUNT }).map(() => ({
      x: new Animated.Value(Math.random() * width),
      y: new Animated.Value(Math.random() * height),
      opacity: new Animated.Value(Math.random() * 0.25),
      scale: new Animated.Value(0.5 + Math.random() * 0.8),
      icon: ICONS[Math.floor(Math.random() * ICONS.length)],
      speed: 15000 + Math.random() * 20000,
    }))
  ).current;

  useEffect(() => {
    let isActive = true;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.35, duration: 4000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.1, duration: 4000, useNativeDriver: true }),
      ])
    );
    loop.start();

    particles.forEach((p) => {
      const animate = () => {
        if (!isActive) return;
        const toX = Math.random() * width;
        const toY = Math.random() * height;

        Animated.parallel([
          Animated.timing(p.x, { toValue: toX, duration: p.speed, useNativeDriver: true }),
          Animated.timing(p.y, { toValue: toY, duration: p.speed, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(p.opacity, { toValue: 0.25, duration: p.speed / 2, useNativeDriver: true }),
            Animated.timing(p.opacity, { toValue: 0.04, duration: p.speed / 2, useNativeDriver: true }),
          ]),
        ]).start(({ finished }) => {
          if (finished && isActive) animate();
        });
      };
      animate();
    });

    return () => {
      isActive = false;
      loop.stop();
      pulseAnim.stopAnimation();
      particles.forEach((p) => {
        p.x.stopAnimation();
        p.y.stopAnimation();
        p.opacity.stopAnimation();
      });
    };
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.bg1, '#1A0B1A', COLORS.bg]}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[StyleSheet.absoluteFill, { opacity: pulseAnim }]} pointerEvents="none">
        <LinearGradient
          colors={['rgba(255, 0, 255, 0.08)', 'transparent', 'rgba(0, 255, 159, 0.08)']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {particles.map((p, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            styles.particle,
            {
              transform: [{ translateX: p.x }, { translateY: p.y }, { scale: p.scale }],
              opacity: p.opacity,
            },
          ]}
        >
          <Text style={styles.particleText}>{p.icon}</Text>
        </Animated.View>
      ))}

      <LinearGradient
        colors={['rgba(255,255,255,0.02)', 'transparent', 'rgba(255,0,60,0.03)']}
        style={styles.vignette}
        pointerEvents="none"
      />

      <View style={styles.contentLayer}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  particle: {
    position: 'absolute',
    zIndex: 0,
  },
  particleText: {
    fontSize: 18,
    color: COLORS.primary,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  contentLayer: {
    flex: 1,
    zIndex: 1,
  },
});
