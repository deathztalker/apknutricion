import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { COLORS, FONTS, RADIUS } from '../constants/theme';
import { useAuthStore } from '../store/authStore';
import TerminalBackground from '../components/TerminalBackground';
import { LinearGradient } from 'expo-linear-gradient';

export default function Login() {
  const { login, pin: currentPin, setPin: storeSetPin, _hasHydrated } = useAuthStore();
  const hasPin = !!currentPin;

  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(!hasPin);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const skullAnim = useRef(new Animated.Value(0)).current;
  const flickerAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (_hasHydrated) {
      setIsSignUp(!currentPin);
    }
  }, [_hasHydrated, currentPin]);

  useEffect(() => {
    const skullLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(skullAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(skullAnim, { toValue: 0, duration: 2000, useNativeDriver: true }),
      ])
    );
    const flickerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flickerAnim, { toValue: 0.7, duration: 100, useNativeDriver: true }),
        Animated.timing(flickerAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
        Animated.delay(3000),
        Animated.timing(flickerAnim, { toValue: 0.4, duration: 50, useNativeDriver: true }),
        Animated.timing(flickerAnim, { toValue: 1, duration: 50, useNativeDriver: true }),
      ])
    );
    const fadeIn = Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true });

    fadeIn.start();
    skullLoop.start();
    flickerLoop.start();

    return () => {
      fadeIn.stop();
      skullLoop.stop();
      flickerLoop.stop();
      fadeAnim.stopAnimation();
      skullAnim.stopAnimation();
      flickerAnim.stopAnimation();
    };
  }, []);

  const skullScale = skullAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  const skullOpacity = skullAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1],
  });

  async function handleAuth() {
    if (!pin.trim()) {
      Alert.alert('ERROR DE SISTEMA', 'PIN DE ACCESO REQUERIDO');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        storeSetPin(pin.trim());
        login(pin.trim());
        router.replace('/(app)/dashboard');
      } else {
        const success = login(pin.trim());
        if (success) {
          router.replace('/(app)/dashboard');
        } else {
          Alert.alert('ACCESO DENEGADO', 'PIN INCORRECTO. INTENTO FALLIDO.');
        }
      }
    } catch (error: any) {
      Alert.alert('ACCESO DENEGADO', `ERROR DE NÚCLEO: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <TerminalBackground>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Animated.View style={[styles.loginBox, { opacity: fadeAnim }]}>
            <View style={styles.header}>
              <Animated.View style={{ transform: [{ scale: skullScale }], opacity: skullOpacity }}>
                <View style={styles.avatarContainer}>
                  <Image source={require('../assets/images/camila_avatar.jpg')} style={styles.avatar} />
                </View>
              </Animated.View>
              <Animated.Text style={[styles.title, { opacity: flickerAnim }]} numberOfLines={1} adjustsFontSizeToFit>
                MEOW CLUB
              </Animated.Text>
              <Text style={styles.subtitle}>CLÍNICA NUTRICIONAL MINSAL · MODO OFFLINE 🐱💀</Text>
              <View style={styles.line} />
            </View>

            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{isSignUp ? 'CREAR PIN MAESTRO' : 'PIN DE ACCESO'}</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.input}
                    placeholder="••••"
                    placeholderTextColor={COLORS.muted}
                    value={pin}
                    onChangeText={setPin}
                    secureTextEntry
                    keyboardType="numeric"
                    maxLength={8}
                    returnKeyType="done"
                    onSubmitEditing={handleAuth}
                  />
                </View>
                <Text style={{ color: COLORS.muted, fontSize: 11, textAlign: 'center' }}>
                  PIN local de 4 a 8 dígitos · Tus datos quedan 100% en tu dispositivo
                </Text>
              </View>

              <TouchableOpacity
                style={styles.authButton}
                onPress={handleAuth}
                disabled={loading}
              >
                <LinearGradient
                  colors={[COLORS.crimson, '#800000']}
                  style={StyleSheet.absoluteFill}
                />
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.authButtonText}>{isSignUp ? 'SINTETIZAR PIN' : 'SINCRONIZAR'}</Text>
                )}
              </TouchableOpacity>

              {!hasPin && !isSignUp && (
                <TouchableOpacity
                  style={styles.switchButton}
                  onPress={() => setIsSignUp(true)}
                >
                  <Text style={styles.switchButtonText}>¿NUEVO ESPECTRO? CREAR PIN</Text>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TerminalBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  loginBox: {
    backgroundColor: 'rgba(5, 5, 5, 0.88)',
    borderWidth: 2,
    borderColor: COLORS.orange,
    borderRadius: RADIUS.lg,
    padding: 24,
    shadowColor: COLORS.orange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 16,
  },
  header: { alignItems: 'center', marginBottom: 22 },
  avatarContainer: {
    padding: 4,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 0, 255, 0.1)',
    borderWidth: 2,
    borderColor: COLORS.pink,
    overflow: 'hidden',
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    resizeMode: 'cover',
  },
  title: {
    fontSize: 38,
    fontFamily: FONTS.horror,
    color: COLORS.white,
    marginTop: 12,
    letterSpacing: 3,
    textAlign: 'center',
    textShadowColor: COLORS.orange,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitle: {
    fontSize: 10,
    color: COLORS.purple,
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontWeight: '900',
    marginTop: 6,
    textAlign: 'center',
  },
  line: {
    width: '45%',
    height: 3,
    backgroundColor: COLORS.orange,
    marginTop: 14,
  },
  form: { gap: 18 },
  inputGroup: { gap: 8 },
  label: { fontSize: 11, fontWeight: '900', color: COLORS.bone, letterSpacing: 1.5, textTransform: 'uppercase' },
  inputWrapper: {
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: COLORS.dim,
    borderRadius: 8,
    paddingHorizontal: 16,
    height: 54,
  },
  input: {
    flex: 1,
    color: COLORS.white,
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
    letterSpacing: 10,
  },
  authButton: {
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    backgroundColor: COLORS.orange,
    elevation: 12,
  },
  authButtonText: {
    color: COLORS.white,
    fontSize: 22,
    fontFamily: FONTS.horror,
    letterSpacing: 2.5,
  },
  switchButton: {
    padding: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  switchButtonText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    textDecorationLine: 'underline',
  },
});
