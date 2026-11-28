import { View, Text, StyleSheet, Animated, Image, ScrollView, TouchableOpacity } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SHADOWS, FONTS, RADIUS, SPACING } from '../constants/theme';
import TerminalBackground from '../components/TerminalBackground';
import CyberButton from '../components/CyberButton';
import { useAuthStore } from '../store/authStore';
import { safeImpact, safeNotification, safeSelection, HapticStyle, HapticType } from '../lib/haptics';

const SEQUENCE = [
  '> INICIANDO KERNEL PUNK...',
  '> DESPERTANDO A LA BESTIA...',
  '> CARGANDO ACORDES METABÓLICOS...',
  '> VERIFICANDO FIRMA DE ENCRIPTACIÓN MISFITS...',
  '[ OK ] ACCESO FIEND CLUB AUTORIZADO',
];

export default function Index() {
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scannerAnim = useRef(new Animated.Value(0)).current;
  const glitchX = useRef(new Animated.Value(0)).current;
  const glitchOpacity = useRef(new Animated.Value(1)).current;
  const scrollViewRef = useRef<ScrollView>(null);

  const [bootLines, setBootLines] = useState<string[]>([]);
  const [bootComplete, setBootComplete] = useState(false);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      if (index < SEQUENCE.length) {
        const line = SEQUENCE[index];
        setBootLines((prev) => [...prev, line]);
        safeImpact(HapticStyle.Light);
        index++;
      } else {
        clearInterval(interval);
        setBootComplete(true);
        safeNotification(HapticType.Success);
      }
    }, 200);
    return () => clearInterval(interval);
  }, []);

  const skipBoot = () => {
    if (bootComplete) return;
    safeSelection();
    setBootLines(SEQUENCE);
    setBootComplete(true);
  };

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [bootLines]);

  useFocusEffect(
    useCallback(() => {
      const xLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glitchX, { toValue: 4, duration: 50, useNativeDriver: true }),
          Animated.timing(glitchX, { toValue: -4, duration: 50, useNativeDriver: true }),
          Animated.timing(glitchX, { toValue: 0, duration: 50, useNativeDriver: true }),
          Animated.delay(2000),
        ])
      );

      const opLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glitchOpacity, { toValue: 0.4, duration: 50, useNativeDriver: true }),
          Animated.timing(glitchOpacity, { toValue: 1, duration: 50, useNativeDriver: true }),
          Animated.delay(2000),
        ])
      );

      const scanLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(scannerAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(scannerAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
        ])
      );

      const introAnim = Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]);
      introAnim.start();
      xLoop.start();
      opLoop.start();
      scanLoop.start();

      return () => {
        xLoop.stop();
        opLoop.stop();
        scanLoop.stop();
        glitchX.stopAnimation();
        glitchOpacity.stopAnimation();
        scannerAnim.stopAnimation();
        fadeAnim.stopAnimation();
        slideAnim.stopAnimation();
      };
    }, [])
  );

  const laserTranslateY = scannerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 60],
  });

  return (
    <TerminalBackground>
      <View style={[styles.content, { paddingTop: Math.max(insets.top, 40) + 20 }]}>
        <Animated.View style={[styles.header, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.iconContainer}>
            <Image source={require('../assets/images/camila_avatar.jpg')} style={styles.avatar} />
            <Animated.View style={[styles.scanLaser, { transform: [{ translateY: laserTranslateY }] }]} />
          </View>
          <Animated.View style={{ transform: [{ translateX: glitchX }], opacity: glitchOpacity }}>
            <Text style={styles.title}>
              [ MEOW CLUB //_ ]{'\n'}
              <Text style={{ color: COLORS.primary }}>METABOLIC FIEND 🐱💀</Text>
            </Text>
          </Animated.View>
          <View style={styles.divider} />
          <Text style={styles.subtitle}>CLÍNICA NUTRICIONAL MINSAL · v9</Text>
        </Animated.View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={skipBoot}
          style={styles.consoleContainer}
        >
          <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false}>
            {bootLines.map((line, i) => (
              <Text
                key={i}
                style={{
                  color: line.includes('[ OK ]') ? COLORS.neon : line.includes('FIEND') ? COLORS.crimson : COLORS.muted,
                  fontFamily: FONTS.space,
                  fontSize: 11,
                  marginBottom: 5,
                  letterSpacing: 0.8,
                }}
              >
                {line}
              </Text>
            ))}
          </ScrollView>
          {!bootComplete && (
            <Text style={{ color: COLORS.dim, fontSize: 9, fontFamily: FONTS.space, textAlign: 'right', marginTop: 4 }}>
              TOCAR PARA SALTAR INTRO 🐾
            </Text>
          )}
        </TouchableOpacity>

        <Animated.View style={[styles.buttonContainer, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {hasHydrated && (
            <>
              {isAuthenticated ? (
                <CyberButton
                  title="ENTRAR AL SISTEMA"
                  onPress={async () => {
                    await safeImpact(HapticStyle.Heavy);
                    router.replace('/(app)/dashboard');
                  }}
                  color={COLORS.neon}
                  icon={<Ionicons name="enter" size={24} color={COLORS.neon} />}
                  style={{ width: '100%' }}
                />
              ) : (
                <CyberButton
                  title="INICIAR SESIÓN"
                  onPress={async () => {
                    await safeImpact(HapticStyle.Medium);
                    router.push('/login');
                  }}
                  color={COLORS.crimson}
                  icon={<Ionicons name="key" size={24} color={COLORS.crimson} />}
                  style={{ width: '100%' }}
                />
              )}
            </>
          )}
        </Animated.View>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Text style={styles.copyright}>© 2026 CAMILA OLIVARES ARCE · NUTRIHORROR</Text>
          <Text style={styles.systemStatus}>
            ESTADO:{' '}
            <Text style={{ color: COLORS.neon, fontFamily: FONTS.horror, fontSize: 13 }}>
              {bootComplete ? 'SISTEMA LISTO · MODO OFFLINE' : 'INICIANDO...'}
            </Text>
          </Text>
        </View>
      </View>
    </TerminalBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingTop: SPACING.xl, paddingBottom: SPACING.lg },
  header: { alignItems: 'center', marginBottom: SPACING.md },
  iconContainer: {
    padding: 6,
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.pink,
    backgroundColor: 'rgba(255, 0, 255, 0.1)',
    overflow: 'hidden',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: RADIUS.md,
    resizeMode: 'cover',
  },
  scanLaser: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.neon,
    elevation: 5,
  },
  title: {
    fontFamily: FONTS.space,
    fontSize: 22,
    color: COLORS.white,
    textAlign: 'center',
    letterSpacing: 2,
    textShadowColor: COLORS.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  divider: {
    width: 56,
    height: 3,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    marginVertical: SPACING.sm,
    ...SHADOWS.primary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    letterSpacing: 3,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  buttonContainer: { width: '100%', maxWidth: 320, marginTop: SPACING.sm },
  footer: {
    paddingTop: 12,
    alignItems: 'center',
    gap: 4,
  },
  copyright: {
    fontSize: 9,
    color: COLORS.dim,
    letterSpacing: 2,
    fontFamily: FONTS.space,
    textTransform: 'uppercase',
  },
  systemStatus: {
    fontSize: 10,
    color: COLORS.muted,
    letterSpacing: 2,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  consoleContainer: {
    height: 140,
    width: '100%',
    marginBottom: 24,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 0, 60, 0.3)',
    borderRadius: RADIUS.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.crimson,
  },
});
