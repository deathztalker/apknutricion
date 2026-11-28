import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../../constants/theme';

interface CyberInputProps extends Omit<TextInputProps, 'onChange' | 'value'> {
  label: string;
  value: string | number | undefined;
  onChange: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  color?: string;
  unit?: string;
  helperText?: string;
}

export default function CyberInput({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  color = COLORS.neon,
  unit,
  helperText,
  ...props
}: CyberInputProps) {
  const [focused, setFocused] = useState(false);
  const strVal = String(value ?? '');
  const showClear = focused && strVal.length > 0 && !multiline;

  return (
    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, focused && { color }]}>{label}</Text>
      <View
        style={[
          styles.inputBox,
          multiline && styles.multilineBox,
          focused && { borderColor: color, backgroundColor: 'rgba(255,255,255,0.05)' },
        ]}
      >
        <TextInput
          style={[styles.input, multiline && styles.multiline]}
          value={strVal}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={COLORS.dim}
          multiline={multiline}
          keyboardAppearance="dark"
          selectionColor={color}
          {...props}
        />
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        {showClear ? (
          <TouchableOpacity
            onPress={() => onChange('')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.clearBtn}
          >
            <Ionicons name="close-circle" size={18} color={COLORS.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inputGroup: {
    flex: 1,
    marginBottom: 14,
    minWidth: 140,
  },
  inputLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.bone,
    marginBottom: 6,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 8,
    paddingHorizontal: 14,
  },
  multilineBox: {
    minHeight: 112,
    alignItems: 'flex-start',
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 10,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
    paddingVertical: 4,
  },
  unit: {
    color: COLORS.muted,
    fontSize: 11,
    fontFamily: FONTS.space,
    fontWeight: '800',
    marginLeft: 6,
  },
  clearBtn: {
    marginLeft: 6,
  },
  helper: {
    color: COLORS.dim,
    fontSize: 10,
    marginTop: 4,
  },
});
