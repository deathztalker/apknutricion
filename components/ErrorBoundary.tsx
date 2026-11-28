import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { COLORS, SPACING, RADIUS } from '../constants/theme';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMsg: string;
  errorStack: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMsg: '',
    errorStack: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMsg: error?.message || 'UNKNOWN_FATAL_ERROR',
      errorStack: error?.stack || '',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[KERNEL PANIC]', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMsg: '', errorStack: '' });
    try {
      router.replace('/');
    } catch {
      // Fallback already clears error state
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <View style={styles.alertBox}>
            <Text style={styles.badge}>!</Text>
            <Text style={styles.title}>SISTEMA COMPROMETIDO</Text>
            <Text style={styles.subtitle}>
              KERNEL PANIC — SE HA DETECTADO UNA ANOMALÍA EN EL NÚCLEO.
            </Text>

            <ScrollView style={styles.codeBlock} contentContainerStyle={{ paddingBottom: 8 }}>
              <Text style={styles.codeText}>
                ERR_TRACE: {this.state.errorMsg}
                {this.state.errorStack ? `\n\n${this.state.errorStack.slice(0, 600)}` : ''}
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.rebootBtn}
              onPress={this.handleReset}
              activeOpacity={0.75}
            >
              <Text style={styles.rebootTxt}>REINICIAR SUBSISTEMA</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  alertBox: {
    backgroundColor: '#0A0A0E',
    borderWidth: 2,
    borderColor: COLORS.crimson,
    borderRadius: RADIUS.md,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: COLORS.crimson,
    color: COLORS.crimson,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 44,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.crimson,
    marginTop: SPACING.md,
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.white,
    textAlign: 'center',
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
    opacity: 0.85,
    lineHeight: 18,
  },
  codeBlock: {
    backgroundColor: 'rgba(255, 0, 60, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.crimson,
    padding: SPACING.md,
    width: '100%',
    maxHeight: 180,
    marginBottom: SPACING.xl,
  },
  codeText: {
    fontFamily: 'monospace',
    color: COLORS.pink,
    fontSize: 11,
  },
  rebootBtn: {
    backgroundColor: COLORS.crimson,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: RADIUS.sm,
  },
  rebootTxt: {
    color: COLORS.bg,
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 1,
  },
});
