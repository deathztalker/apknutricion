import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../../constants/theme';

export function SectionHeader({ title, icon, color }: { title: string, icon: any, color: string }) {
  return (
    <View style={[styles.sectionHeader, { borderLeftColor: color }]}>
      <Ionicons name={icon} size={24} color={color} />
      <Text style={[styles.sectionTitle, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {title}
      </Text>
    </View>
  );
}

export function ResultBox({ label, value, sub, color }: { label: string, value: string, sub?: string, color: string }) {
  return (
    <View style={[styles.resBox, { borderBottomColor: color }]}>
      <Text style={styles.resLabel} numberOfLines={1}>{label}</Text>
      <Text
        style={[styles.resValue, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
      >
        {value}
      </Text>
      {sub && <Text style={styles.resSub} numberOfLines={2}>{sub}</Text>}
    </View>
  );
}

export function MacroBox({ label, grams, gkg, color }: { label: string, grams: number, gkg: number, color: string }) {
  return (
    <View style={[styles.macroBox, { borderLeftColor: color }]}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={[styles.macroGrams, { color }]}>{grams.toFixed(0)}G</Text>
      <Text style={styles.macroGkg}>{gkg.toFixed(1)} G/KG</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 10, 
    borderLeftWidth: 5, 
    paddingLeft: 12, 
    paddingRight: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,0,60,0.08)', 
    paddingVertical: 10,
    marginBottom: 8
  },
  sectionTitle: { 
    fontSize: 20, 
    fontFamily: FONTS.horror, 
    letterSpacing: 1.5, 
    textShadowColor: '#000', 
    textShadowRadius: 3,
    flexShrink: 1,
  },
  resBox: { 
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 140,
    backgroundColor: COLORS.bg2, 
    padding: 14, 
    borderBottomWidth: 3, 
    gap: 4, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.35, 
    shadowRadius: 8, 
    elevation: 5, 
    borderRadius: 10 
  },
  resLabel: { fontSize: 10, fontWeight: '900', color: COLORS.muted, letterSpacing: 0.8 },
  resValue: { fontSize: 20, fontWeight: '900', fontFamily: FONTS.space },
  resSub: { fontSize: 10, color: COLORS.bone, fontWeight: '800', textTransform: 'uppercase' },
  
  macroBox: { 
    backgroundColor: COLORS.bg2, 
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderLeftWidth: 6, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    shadowColor: '#000', 
    shadowOpacity: 0.3, 
    shadowRadius: 6, 
    borderRadius: 10 
  },
  macroLabel: { fontSize: 12, fontWeight: '900', color: COLORS.muted, letterSpacing: 1 },
  macroGrams: { fontSize: 22, fontWeight: '900', fontFamily: FONTS.space },
  macroGkg: { fontSize: 12, color: COLORS.bone, fontWeight: 'bold', fontFamily: FONTS.space },
});
