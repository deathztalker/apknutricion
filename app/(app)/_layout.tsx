import { Stack, router } from 'expo-router';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { useEffect } from 'react';
import { COLORS } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import ErrorBoundary from '../../components/ErrorBoundary';

export default function AppLayout() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const hasHydrated = useAuthStore((state) => state._hasHydrated);

  useEffect(() => {
    if (hasHydrated && !isAuthenticated) {
      router.replace('/');
    }
  }, [hasHydrated, isAuthenticated]);

  if (!hasHydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.neon} />
      </View>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <ErrorBoundary>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Stack.Screen name="dashboard" options={{ title: 'TABLERO DE SISTEMA' }} />
        <Stack.Screen name="patient/[id]" options={{ title: 'EXPEDIENTE DEL SUJETO' }} />
        <Stack.Screen name="patient/new" options={{ title: 'INICIALIZAR SUJETO', presentation: 'modal' }} />
        <Stack.Screen name="calculator" options={{ title: 'SOBREESCRITURA BIOMÉTRICA' }} />
        <Stack.Screen name="patient/[id]/labs" options={{ title: 'TERMINAL BIOQUÍMICO' }} />
        <Stack.Screen name="meal-plan/new" options={{ title: 'CONSTRUCTOR DE PORCIONES' }} />
        <Stack.Screen name="biochemical/new" options={{ title: 'TERMINAL BIOQUÍMICO' }} />
        <Stack.Screen name="lifestyle/new" options={{ title: 'RUTINA VITAL' }} />
        <Stack.Screen name="ai-chat" options={{ title: 'NUTRIBOT IA', presentation: 'modal' }} />
      </Stack>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
