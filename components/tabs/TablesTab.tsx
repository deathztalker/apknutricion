import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, FONTS } from '../../constants/theme';
import { SectionHeader } from '../ui/LayoutComponents';
import { safeSelection } from '../../lib/haptics';

export default function TablesTab() {
  const [libTab, setLibTab] = useState<'antro' | 'diet' | 'labs' | 'formulas'>('antro');

  return (
    <View style={styles.section}>
      <SectionHeader title="BIBLIOTECA CLÍNICA" icon="library" color={COLORS.bone} />
      
      <View style={styles.libTabs}>
        <TouchableOpacity style={[styles.libTab, libTab === 'antro' && styles.activeLibTab]} onPress={() => { safeSelection(); setLibTab('antro'); }}>
          <Text style={[styles.libTabText, libTab === 'antro' && { color: COLORS.orange }]} numberOfLines={1} adjustsFontSizeToFit>ANTROPO</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.libTab, libTab === 'diet' && styles.activeLibTab]} onPress={() => { safeSelection(); setLibTab('diet'); }}>
          <Text style={[styles.libTabText, libTab === 'diet' && { color: COLORS.orange }]} numberOfLines={1} adjustsFontSizeToFit>DIETO</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.libTab, libTab === 'labs' && styles.activeLibTab]} onPress={() => { safeSelection(); setLibTab('labs'); }}>
          <Text style={[styles.libTabText, libTab === 'labs' && { color: COLORS.orange }]} numberOfLines={1} adjustsFontSizeToFit>LABS</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.libTab, libTab === 'formulas' && styles.activeLibTab]} onPress={() => { safeSelection(); setLibTab('formulas'); }}>
          <Text style={[styles.libTabText, libTab === 'formulas' && { color: COLORS.orange }]} numberOfLines={1} adjustsFontSizeToFit>FÓRMULAS</Text>
        </TouchableOpacity>
      </View>

      {libTab === 'antro' && (
        <View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>IMC ADULTO (OMS)</Text>
            <TableRow label="Bajo Peso" value="< 18.5" color={COLORS.sky} />
            <TableRow label="Normal" value="18.5 - 24.9" color={COLORS.neon} />
            <TableRow label="Sobrepeso" value="25.0 - 29.9" color={COLORS.gold} />
            <TableRow label="Obesidad Grado I" value="30.0 - 34.9" color={COLORS.red} />
            <TableRow label="Obesidad Grado II" value="35.0 - 39.9" color={COLORS.red} />
            <TableRow label="Obesidad Mórbida" value="≥ 40.0" color={COLORS.purple} />
          </View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>IMC ADULTO MAYOR (EMPAM MINSAL 65+)</Text>
            <TableRow label="Enflaquecido / Bajo Peso" value="< 23.0" color={COLORS.sky} />
            <TableRow label="Normal (EMPAM)" value="23.0 - 27.9" color={COLORS.neon} />
            <TableRow label="Sobrepeso (EMPAM)" value="28.0 - 31.9" color={COLORS.gold} />
            <TableRow label="Obesidad (EMPAM)" value="≥ 32.0" color={COLORS.red} />
          </View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>RIESGO CARDIOVASCULAR (MINSAL CHILE / PSCV)</Text>
            <TableRow label="Mujeres < 80 cm" value="Normal" color={COLORS.neon} />
            <TableRow label="Mujeres 80 - 87 cm" value="Riesgo Aumentado" color={COLORS.gold} />
            <TableRow label="Mujeres ≥ 88 cm" value="Riesgo Alto" color={COLORS.red} />
            <View style={{height: 10}} />
            <TableRow label="Hombres < 90 cm" value="Normal" color={COLORS.neon} />
            <TableRow label="Hombres 90 - 101 cm" value="Riesgo Aumentado (MINSAL)" color={COLORS.gold} />
            <TableRow label="Hombres ≥ 102 cm" value="Riesgo Alto" color={COLORS.red} />
          </View>
        </View>
      )}

      {libTab === 'diet' && (
        <View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>REQUERIMIENTOS DE PROTEÍNAS</Text>
            <TableRow label="Adulto Sano" value="0.8 - 1.0 g/kg" color={COLORS.neon} />
            <TableRow label="Adulto Mayor" value="1.0 - 1.2 g/kg" color={COLORS.sky} />
            <TableRow label="Deportista Fuerza" value="1.6 - 2.2 g/kg" color={COLORS.poison} />
            <TableRow label="ERC Sin Diálisis" value="0.6 - 0.8 g/kg" color={COLORS.gold} />
            <TableRow label="ERC Con Diálisis" value="1.2 - 1.4 g/kg" color={COLORS.red} />
            <TableRow label="Hipercatabólico (UCI/Quemado)" value="1.5 - 2.5 g/kg" color={COLORS.purple} />
          </View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>OTROS MACRONUTRIENTES Y AGUA</Text>
            <TableRow label="Lípidos (General)" value="20% - 35% VCT" color={COLORS.gold} />
            <TableRow label="Carbohidratos" value="45% - 60% VCT" color={COLORS.pink} />
            <TableRow label="Fibra (Mínimo)" value="25 - 30 g/día" color={COLORS.poison} />
            <View style={{height: 10}} />
            <TableRow label="Agua (Adulto Sano)" value="35 ml/kg" color={COLORS.sky} />
            <TableRow label="Agua (Adulto Mayor)" value="30 ml/kg" color={COLORS.sky} />
            <TableRow label="Agua (Insuficiencia Cardíaca)" value="≤ 1.5 - 2 L/día" color={COLORS.red} />
          </View>
        </View>
      )}

      {libTab === 'labs' && (
        <View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>PERFIL METABÓLICO (MINSAL / ADA)</Text>
            <TableRow label="Glucosa Ayunas" value="70 - 99 mg/dL (≥126 DM)" color={COLORS.neon} />
            <TableRow label="HbA1c" value="< 5.7% (<6.5% Prediab)" color={COLORS.neon} />
            <TableRow label="HOMA-IR" value="< 2.5 (Resistencia ≥2.5)" color={COLORS.sky} />
            <TableRow label="TSH" value="0.4 - 4.0 uUI/mL" color={COLORS.purple} />
            <TableRow label="Vitamina D" value="30 - 100 ng/mL" color={COLORS.gold} />
          </View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>PERFIL LIPÍDICO &amp; RENAL (PSCV / KDIGO)</Text>
            <TableRow label="Colesterol Total" value="< 200 mg/dL" color={COLORS.neon} />
            <TableRow label="HDL Hombres / Mujeres" value="≥ 40 / ≥ 50 mg/dL" color={COLORS.sky} />
            <TableRow label="LDL (Prevención CV)" value="< 100 mg/dL (<70 Alto R.)" color={COLORS.gold} />
            <TableRow label="Triglicéridos" value="< 150 mg/dL" color={COLORS.orange} />
            <TableRow label="Ácido Úrico ♂ / ♀" value="≤ 7.0 / ≤ 6.0 mg/dL" color={COLORS.pink} />
          </View>
        </View>
      )}

      {libTab === 'formulas' && (
        <View>
          <View style={styles.tableCard}>
            <Text style={styles.tableTitle}>ECUACIONES MATEMÁTICAS DEL NÚCLEO</Text>
            <View style={{ gap: 20, marginTop: 10 }}>
              <View>
                <Text style={{ color: COLORS.purple, fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>TFG CKD-EPI 2021 (ESTÁNDAR MINSAL / KDIGO 2024)</Text>
                <Text style={{ color: COLORS.bone, fontSize: 11, lineHeight: 16 }}>142 × min(Cr/κ, 1)^α × max(Cr/κ, 1)^(-1.200) × 0.9938^Edad × (1.012 ♀)</Text>
                <Text style={{ color: COLORS.dim, fontSize: 10, marginTop: 4 }}>* κ=0.7 ♀ / 0.9 ♂ · α=-0.241 ♀ / -0.302 ♂ (mL/min/1.73m²). Cockcroft-Gault se usa para ajuste farmacológico.</Text>
              </View>
              <View>
                <Text style={{ color: COLORS.pink, fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>TASA METABÓLICA BASAL (MIFFLIN-ST JEOR)</Text>
                <Text style={{ color: COLORS.bone, fontSize: 11, lineHeight: 16 }}>(10 × Peso Kg) + (6.25 × Talla cm) - (5 × Edad) + Constante(S)</Text>
                <Text style={{ color: COLORS.dim, fontSize: 10, marginTop: 4 }}>* Hombres S = +5 | Mujeres S = -161 | Peso Ajustado = PI + 0.25 × (Actual - PI)</Text>
              </View>
              <View>
                <Text style={{ color: COLORS.sky, fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>TALLA ESTIMADA POR RODILLA (CHUMLEA)</Text>
                <Text style={{ color: COLORS.bone, fontSize: 11, lineHeight: 16 }}>Hombres: [64.19 - (0.04 × Edad)] + (2.02 × Altura Rodilla){'\n'}Mujeres: [84.88 - (0.24 × Edad)] + (1.83 × Altura Rodilla)</Text>
              </View>
              <View>
                <Text style={{ color: COLORS.gold, fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>HOMA-IR &amp; SARCOPENIA (EWGSOP2)</Text>
                <Text style={{ color: COLORS.bone, fontSize: 11, lineHeight: 16 }}>HOMA-IR = (Glucosa mg/dL × Insulina µUI/mL) / 405 (≥ 2.5 Resistencia){'\n'}Fuerza de Agarre EWGSOP2: Hombres &lt; 27 kg | Mujeres &lt; 16 kg</Text>
              </View>
              <View>
                <Text style={{ color: COLORS.poison, fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>SOMATOTIPO (HEATH-CARTER)</Text>
                <Text style={{ color: COLORS.bone, fontSize: 11, lineHeight: 16 }}>Endomorfia: Sumatoria de Pliegues (Tri+Sub+Sup) corregida por talla.{'\n'}Mesomorfia: Diámetros óseos y perímetros corregidos (brazo/pantorrilla).{'\n'}Ectomorfia: Basada en el HWR (Talla / Peso^(1/3)).</Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

function TableRow({ label, value, color }: { label: string, value: string, color: string }) {
  return (
    <View style={styles.tableRow}>
      <Text style={styles.tableLabel}>{label}</Text>
      <Text style={[styles.tableValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 20 },
  libTabs: { flexDirection: 'row', backgroundColor: '#000', borderWidth: 1.5, borderColor: COLORS.dim, marginBottom: 20, borderRadius: 6 },
  libTab: { flex: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeLibTab: { borderBottomColor: COLORS.orange, backgroundColor: 'rgba(255, 107, 0, 0.1)' },
  libTabText: { color: COLORS.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  tableCard: { backgroundColor: COLORS.bg2, padding: 20, borderWidth: 1.5, borderColor: COLORS.dim, marginBottom: 15, borderRadius: 8 },
  tableTitle: { fontSize: 14, fontWeight: '900', color: COLORS.orange, marginBottom: 20, letterSpacing: 1.5, fontFamily: FONTS.horror },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.dim },
  tableLabel: { color: COLORS.bone, fontSize: 13, fontWeight: '900' },
  tableValue: { fontSize: 14, fontWeight: '900' },
});
