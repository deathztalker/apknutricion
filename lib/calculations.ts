// lib/calculations.ts — Motor de Cálculos Clínicos MINSAL Chile / EMPAM / KDIGO 2024
import { CalculationResult, MacroResult, RecordFormData } from '@/types';
import { COLORS } from '@/constants/theme';

const n = (v: string | undefined | number): number => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (!v) return 0;
  const parsed = parseFloat(String(v).trim().replace(',', '.'));
  return isNaN(parsed) || !isFinite(parsed) ? 0 : parsed;
};

const ni = (v: string | undefined | number): number => {
  if (typeof v === 'number') return isFinite(v) ? Math.trunc(v) : 0;
  if (!v) return 0;
  const parsed = parseInt(String(v).trim(), 10);
  return isNaN(parsed) ? 0 : parsed;
};

const parseMacroPct = (v: string | undefined, fallback: number): number => {
  if (v === undefined || v === null || String(v).trim() === '') return fallback;
  const parsed = parseFloat(String(v).trim().replace(',', '.'));
  return isNaN(parsed) || !isFinite(parsed) ? fallback : parsed;
};

// ── IMC (Índice de Masa Corporal) — OMS / EMPAM MINSAL ─────
export function calcBMI(weight: number, height_cm: number): number | null {
  if (!weight || !height_cm || weight <= 10 || weight > 500 || height_cm <= 50 || height_cm > 300) return null;
  const hm = height_cm / 100;
  return Math.round((weight / (hm * hm)) * 10) / 10;
}

export function bmiStatus(bmi: number, age: number): { status: string; color: string } {
  if (age < 18) return { status: 'Usar curvas OMS / MINSAL Pediatría', color: COLORS.purple };

  // EMPAM Adulto Mayor ≥ 65 años (MINSAL Chile)
  if (age >= 65) {
    if (bmi < 23.0) return { status: 'Enflaquecido / Bajo Peso', color: COLORS.sky };
    if (bmi < 28.0) return { status: 'Normal (EMPAM) ✓', color: COLORS.neon };
    if (bmi < 32.0) return { status: 'Sobrepeso (EMPAM)', color: COLORS.gold };
    return { status: 'Obesidad (EMPAM)', color: COLORS.red };
  }

  if (bmi < 18.5) return { status: 'Bajo Peso', color: COLORS.sky };
  if (bmi < 25) return { status: 'Normal ✓', color: COLORS.neon };
  if (bmi < 30) return { status: 'Sobrepeso', color: COLORS.gold };
  if (bmi < 35) return { status: 'Obesidad Grado I', color: COLORS.red };
  if (bmi < 40) return { status: 'Obesidad Grado II', color: COLORS.red };
  return { status: 'Obesidad Grado III (Mórbida)', color: COLORS.red };
}

// ── Peso Ideal — Lorenz/Broca MINSAL ──────────────────────
export function calcIdealWeight(height_cm: number, sex: 'M' | 'F' | ''): number | null {
  if (!height_cm || !sex || height_cm <= 50 || height_cm > 300) return null;
  if (sex === 'M') return height_cm >= 152 ? 50 + 0.75 * (height_cm - 152) : height_cm - 100;
  return height_cm >= 152 ? 45.5 + 0.67 * (height_cm - 152) : height_cm - 105;
}

// Peso ajustado para obesidad (BEE Patterson)
export function calcAdjustedWeight(actual: number, ideal: number): number | null {
  if (!actual || !ideal || actual <= ideal) return null;
  return Math.round((ideal + 0.25 * (actual - ideal)) * 10) / 10;
}

// ── TMB — Mifflin-St Jeor (MINSAL recomendada) ────────────
export function calcBMR(weight: number, height_cm: number, age: number, sex: 'M' | 'F' | ''): number | null {
  if (!weight || !height_cm || !age || !sex || weight <= 10 || weight > 500 || height_cm <= 50 || height_cm > 300 || age < 0 || age > 130) return null;
  const base = 10 * weight + 6.25 * height_cm - 5 * age;
  return Math.round(sex === 'M' ? base + 5 : base - 161);
}

// ── VCT (Valor Calórico Total) ────────────────────────────
export function calcTDEE(bmr: number, activityFactor: number): number | null {
  if (!bmr || !activityFactor || activityFactor < 0.5 || activityFactor > 3) return null;
  return Math.round(bmr * activityFactor);
}

// ── Requerimiento Hídrico MINSAL ───────────────────────────
export function calcWater(weight: number, age: number): number | null {
  if (!weight || weight <= 10 || weight > 500 || age < 0 || age > 130) return null;
  const ml = age >= 65 ? weight * 30 : weight * 35;
  return Math.round(ml / 100) / 10;
}

// ── Macronutrientes ────────────────────────────────────────
export function calcMacros(kcal: number, protPct: number, choPct: number, fatPct: number, weight: number): MacroResult | null {
  if (!kcal || kcal <= 0 || protPct < 0 || choPct < 0 || fatPct < 0 || Math.abs(protPct + choPct + fatPct - 100) > 0.5) return null;
  const protG = Math.round((kcal * (protPct / 100)) / 4);
  const choG = Math.round((kcal * (choPct / 100)) / 4);
  const fatG = Math.round((kcal * (fatPct / 100)) / 9);
  return {
    protG,
    choG,
    fatG,
    protGkg: weight && weight > 0 ? Math.round((protG / weight) * 10) / 10 : 0,
    choGkg: weight && weight > 0 ? Math.round((choG / weight) * 10) / 10 : 0,
    fatGkg: weight && weight > 0 ? Math.round((fatG / weight) * 10) / 10 : 0,
  };
}

// ── Cintura / Riesgo Cardiovascular — MINSAL Chile (ENS / PSCV) ─────────
export function calcCVRisk(waist: number, sex: 'M' | 'F' | ''): { risk: string; color: string } | null {
  if (!waist || !sex || waist <= 30 || waist > 300) return null;
  if (sex === 'F') {
    if (waist < 80) return { risk: 'Sin riesgo', color: COLORS.neon };
    if (waist < 88) return { risk: 'Riesgo aumentado (MINSAL ≥80 cm)', color: COLORS.gold };
    return { risk: 'Riesgo alto', color: COLORS.red };
  }
  if (waist < 90) return { risk: 'Sin riesgo', color: COLORS.neon };
  if (waist < 102) return { risk: 'Riesgo aumentado (MINSAL ≥90 cm)', color: COLORS.gold };
  return { risk: 'Riesgo alto', color: COLORS.red };
}

// ── ICT (Índice Cintura-Talla) ─────────────────────────────
export function calcICT(waist: number, height_cm: number): number | null {
  if (!waist || !height_cm || waist <= 30 || waist > 300 || height_cm <= 50 || height_cm > 300) return null;
  return Math.round((waist / height_cm) * 1000) / 1000;
}

// ── Presión Arterial — ESC/ESH 2023 / MINSAL ──────────────
export function bpStatus(pas: number, pad: number): { status: string; color: string } {
  if (!pas || !pad) return { status: '—', color: COLORS.muted };
  if (pas < 90 || pad < 60) return { status: 'Hipotensión', color: COLORS.sky };
  if (pas < 120 && pad < 80) return { status: 'Presión Óptima ✓', color: COLORS.neon };
  if (pas < 130 && pad < 85) return { status: 'Presión Normal', color: COLORS.neon };
  if (pas < 140 && pad < 90) return { status: 'Presión Normal Alta', color: COLORS.gold };
  if (pas < 160 && pad < 100) return { status: 'Hipertensión Grado 1', color: COLORS.red };
  if (pas < 180 && pad < 110) return { status: 'Hipertensión Grado 2', color: COLORS.red };
  return { status: 'Hipertensión Grado 3 / Crisis', color: COLORS.red };
}

// ── Composición Corporal — Faulkner 1983 ──────────────────
export function calcFaulkner(tri: number, sub: number, sup: number, abd: number, weight: number, sex: 'M' | 'F' | '') {
  if (!tri || !sub || !sup || !abd || !weight) return null;
  const sigma = tri + sub + sup + abd;
  const fatPct = Math.round((sigma * 0.153 + 5.783) * 10) / 10;
  const fatMass = Math.round(weight * (fatPct / 100) * 10) / 10;
  const leanMass = Math.round((weight - fatMass) * 10) / 10;

  let category = '';
  if (sex === 'M') {
    category = fatPct < 13 ? 'Atlético' : fatPct < 18 ? 'Fitness' : fatPct < 25 ? 'Aceptable' : 'Obesidad';
  } else if (sex === 'F') {
    category = fatPct < 20 ? 'Atlético' : fatPct < 25 ? 'Fitness' : fatPct < 32 ? 'Aceptable' : 'Obesidad';
  }

  return { sigma, fatPct, fatMass, leanMass, category };
}

// ── Clasificación KDIGO compartida ─────────────────────────
export function kdigoStageFromGFR(gfr: number): { stage: string; color: string } {
  if (gfr >= 90) return { stage: 'G1 — Normal o Elevada', color: COLORS.neon };
  if (gfr >= 60) return { stage: 'G2 — Descenso Leve', color: COLORS.neon };
  if (gfr >= 45) return { stage: 'G3a — Descenso Leve-Moderado', color: COLORS.gold };
  if (gfr >= 30) return { stage: 'G3b — Descenso Moderado-Grave', color: COLORS.gold };
  if (gfr >= 15) return { stage: 'G4 — Descenso Grave', color: COLORS.red };
  return { stage: 'G5 — Falla Renal Establecida', color: COLORS.red };
}

// ── TFG — CKD-EPI 2021 (Estándar MINSAL ERC / KDIGO 2024, mL/min/1.73m²) ──
export function calcCKDEPI2021(creatinine: number, age: number, sex: 'M' | 'F' | '') {
  if (!creatinine || creatinine <= 0 || !age || age < 18 || age > 130 || !sex) return null;
  const kappa = sex === 'F' ? 0.7 : 0.9;
  const alpha = sex === 'F' ? -0.241 : -0.302;
  const sexFactor = sex === 'F' ? 1.012 : 1.0;

  const ratio = creatinine / kappa;
  const rawGfr =
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, age) *
    sexFactor;

  const gfr = Math.round(rawGfr * 10) / 10;
  const { stage, color } = kdigoStageFromGFR(gfr);
  return { gfr, stage, color };
}

// ── TFG — Cockcroft-Gault (Referencia ajuste farmacológico, mL/min) ──
export function calcGFR(creatinine: number, age: number, weight: number, sex: 'M' | 'F' | '') {
  if (!creatinine || creatinine <= 0 || !age || !weight || !sex) return null;
  let gfr = ((140 - age) * weight) / (72 * creatinine);
  if (sex === 'F') gfr *= 0.85;
  gfr = Math.round(gfr * 10) / 10;
  const { stage, color } = kdigoStageFromGFR(gfr);
  return { gfr, stage, color };
}

// ── HOMA-IR (Resistencia a la Insulina) ───────────────────
export function calcHOMAIR(glucoseMg: number, insulinU: number): { value: number; status: string; color: string } | null {
  if (!glucoseMg || !insulinU || glucoseMg <= 0 || insulinU <= 0) return null;
  const value = Math.round(((glucoseMg * insulinU) / 405) * 100) / 100;
  if (value < 2.5) return { value, status: 'Normal ✓', color: COLORS.neon };
  return { value, status: 'Resistencia a la Insulina', color: COLORS.red };
}

// ── Talla Estimada — Chumlea 1985 ─────────────────────────
export function calcChumlea(kneeHeight: number, age: number, sex: 'M' | 'F' | ''): number | null {
  if (!kneeHeight || !age || !sex) return null;
  if (sex === 'M') return Math.round((64.19 - 0.04 * age + 2.02 * kneeHeight) * 10) / 10;
  return Math.round((84.88 - 0.24 * age + 1.83 * kneeHeight) * 10) / 10;
}

// ── Pérdida de Peso (Screening Nutricional) ───────────────
export function calcWeightLoss(usual: number, current: number, weeks: number) {
  if (!usual || !current || usual <= current) return null;
  const pct = Math.round(((usual - current) / usual) * 1000) / 10;
  const kgPerWeek = weeks > 0 ? Math.round(((usual - current) / weeks) * 100) / 100 : null;

  let risk = '';
  let color: string = COLORS.neon;
  if (pct < 5) { risk = 'Bajo'; color = COLORS.neon; }
  else if (pct < 10) { risk = 'Moderado ⚠️'; color = COLORS.gold; }
  else { risk = 'Severo 🚨'; color = COLORS.red; }

  return { pct, kgPerWeek, risk, color };
}

// ── Laboratorio: Clasificación Clínica ─────────────────────
export function labStatus(
  value: number | null | undefined,
  ranges: { low?: number; high?: number; optLow?: number; optHigh?: number }
): { status: string; color: string } {
  if (value === null || value === undefined || isNaN(value)) return { status: '—', color: COLORS.muted };
  const { low, high, optLow, optHigh } = ranges;
  if (low !== undefined && value < low) return { status: 'Bajo', color: COLORS.sky };
  if (high !== undefined && value > high) return { status: 'Alto', color: COLORS.red };
  if (optLow !== undefined && optHigh !== undefined && value >= optLow && value <= optHigh) {
    return { status: 'Óptimo ✓', color: COLORS.neon };
  }
  return { status: 'Aceptable', color: COLORS.gold };
}

export const LAB_RANGES = {
  glucose: { low: 70, high: 99, optLow: 70, optHigh: 99 },
  hba1c: { high: 5.7, optLow: 4.0, optHigh: 5.6 },
  total_chol: { high: 200, optLow: 100, optHigh: 199 },
  hdl_f: { low: 50 },
  hdl_m: { low: 40 },
  ldl: { high: 100, optLow: 0, optHigh: 100 },
  triglycerides: { high: 150, optLow: 0, optHigh: 149 },
  hemoglobin_f: { low: 12 },
  hemoglobin_m: { low: 13 },
  albumin: { low: 3.5, optLow: 3.5, optHigh: 5.0 },
  uric_acid_m: { high: 7.0, optLow: 3.4, optHigh: 7.0 },
  uric_acid_f: { high: 6.0, optLow: 2.4, optHigh: 6.0 },
  tsh: { low: 0.4, high: 4.5, optLow: 0.5, optHigh: 4.0 },
  vitamin_d: { low: 20, optLow: 30, optHigh: 60 },
  homa_ir: { high: 2.5, optLow: 0, optHigh: 2.49 },
};

// ── TMB — Cunningham (Masa Libre de Grasa) ────────────────
export function calcCunningham(leanMassKg: number): number | null {
  if (!leanMassKg || leanMassKg <= 0) return null;
  return Math.round(500 + 22 * leanMassKg);
}

// ── Interpretación MNA (Mini Nutritional Assessment) ─────
export function mnaStatus(score: number): { status: string; color: string } {
  if (score >= 12) return { status: 'Estado Nutricional Normal', color: COLORS.neon };
  if (score >= 8) return { status: 'Riesgo de Desnutrición', color: COLORS.gold };
  return { status: 'Desnutrición Confirmada', color: COLORS.red };
}

// ── Interpretación VGS (Valoración Global Subjetiva) ──────
export function vgsStatus(status: 'A' | 'B' | 'C'): { status: string; color: string } {
  if (status === 'A') return { status: 'Paciente Bien Nutrido', color: COLORS.neon };
  if (status === 'B') return { status: 'Desnutrición Moderada o Riesgo', color: COLORS.gold };
  return { status: 'Desnutrición Severa', color: COLORS.red };
}

// ── Somatotipo — Heath-Carter 1990 ───────────────────────
export function calcSomatotype(
  folds: { tri: number; sub: number; sup: number; abd: number; calf?: number },
  diameters: { humerus: number; femur: number },
  perimeters: { arm: number; calf: number },
  height_cm: number,
  weight_kg: number
) {
  if (
    !folds.tri || !folds.sub || !folds.sup || !folds.abd ||
    !diameters.humerus || !diameters.femur || !perimeters.arm || !perimeters.calf ||
    !height_cm || !weight_kg || height_cm <= 50 || weight_kg <= 10 ||
    folds.tri < 0 || folds.sub < 0 || folds.sup < 0 || folds.abd < 0
  ) return null;

  // 1. Endomorfia (corregida por talla)
  const sumFolds = folds.tri + folds.sub + folds.sup;
  const correctedSum = sumFolds * (170.18 / height_cm);
  const rawEndo =
    -0.7182 +
    0.1451 * correctedSum -
    0.00068 * Math.pow(correctedSum, 2) +
    0.0000014 * Math.pow(correctedSum, 3);
  const endo = Math.max(0.1, rawEndo);

  // 2. Mesomorfia (usa pliegue pantorrilla si está disponible, si no abdominal como fallback)
  const hum = diameters.humerus || 0;
  const fem = diameters.femur || 0;
  const calfFold = folds.calf && folds.calf > 0 ? folds.calf : folds.abd;
  const armCorr = (perimeters.arm || 0) - folds.tri / 10;
  const calfCorr = (perimeters.calf || 0) - calfFold / 10;

  const rawMeso = 0.858 * hum + 0.601 * fem + 0.188 * armCorr + 0.161 * calfCorr - 0.131 * height_cm + 4.5;
  const meso = Math.max(0.1, rawMeso);

  // 3. Ectomorfia (HWR: Height Weight Ratio)
  const hwr = height_cm / Math.pow(weight_kg, 1 / 3);
  let rawEcto = 0.1;
  if (hwr >= 40.75) {
    rawEcto = 0.732 * hwr - 28.58;
  } else if (hwr > 38.25) {
    rawEcto = 0.463 * hwr - 17.63;
  }
  const ecto = Math.max(0.1, rawEcto);

  const endoR = Math.round(endo * 10) / 10;
  const mesoR = Math.round(meso * 10) / 10;
  const ectoR = Math.round(ecto * 10) / 10;

  const x = ectoR - endoR;
  const y = 2 * mesoR - (ectoR + endoR);

  return {
    endo: endoR,
    meso: mesoR,
    ecto: ectoR,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

// ── Sarcopenia (Fuerza de Agarre - EWGSOP2) ───────────────
export function calcSarcopeniaRisk(gripStrength: number | null, sex: 'M' | 'F' | ''): string | null {
  if (!gripStrength || !sex) return null;
  const cutoff = sex === 'M' ? 27 : 16;
  if (gripStrength < cutoff) return 'Probable Sarcopenia (Baja Fuerza Muscular)';
  return 'Fuerza Muscular dentro de Rango Normal';
}

// ── RUT Chileno (Módulo 11) ────────────────────────────────
export function formatChileanRUT(raw: string): string {
  const cleaned = raw.replace(/[^0-9kK]/g, '').toUpperCase();
  if (cleaned.length < 2) return cleaned;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${dv}`;
}

export function validateChileanRUT(rut: string): boolean {
  const cleaned = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (cleaned.length < 2) return false;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  if (!/^\d+$/.test(body) || parseInt(body, 10) === 0) return false;

  let sum = 0;
  let multiplier = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i], 10) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  const remainder = 11 - (sum % 11);
  const expected = remainder === 11 ? '0' : remainder === 10 ? 'K' : String(remainder);
  return dv === expected;
}

// ── CALCULADORA MAESTRA ────────────────────────────────────
export function calculateAll(form: Partial<RecordFormData>, age: number, sex: 'M' | 'F' | ''): CalculationResult {
  const w = n(form.weight_kg);
  const h = n(form.height_cm);
  const waist = n(form.waist_cm);
  const act = n(form.activity_factor) || 1.2;
  const pas = ni(form.systolic_bp);
  const pad = ni(form.diastolic_bp);
  const crea = n(form.creatinine);
  const pp = parseMacroPct(form.macro_prot_pct, 15);
  const pc = parseMacroPct(form.macro_cho_pct, 55);
  const pl = parseMacroPct(form.macro_fat_pct, 30);
  const macroSum = Math.round((pp + pc + pl) * 10) / 10;
  const knee = n(form.knee_height_cm);
  const uw = n(form.usual_weight_kg);
  const lwks = ni(form.weight_loss_weeks);

  const bmi = calcBMI(w, h);
  const bmiSt = bmi && age ? bmiStatus(bmi, age) : null;
  const ideal = calcIdealWeight(h, sex);
  const adj = bmi && bmi >= 30 && ideal ? calcAdjustedWeight(w, ideal) : null;
  const bmr = calcBMR(w, h, age, sex);

  const faulk = calcFaulkner(n(form.fold_triceps), n(form.fold_subscapular), n(form.fold_supraspinal), n(form.fold_abdominal), w, sex);
  const leanMass = faulk?.leanMass ?? n(form.muscle_mass_kg as any);
  const bmrC = calcCunningham(leanMass);

  const finalBmr = bmrC && act >= 1.725 ? bmrC : bmr;
  const tdee = finalBmr ? calcTDEE(finalBmr, act) : null;
  const bmrAdj = bmi && bmi >= 30 && adj ? calcBMR(adj, h, age, sex) : null;
  const adjustedTdee = bmrAdj ? calcTDEE(bmrAdj, act) : null;

  const water = calcWater(w, age);
  const cv = calcCVRisk(waist, sex);
  const ict = calcICT(waist, h);
  const bp = pas && pad ? bpStatus(pas, pad) : null;

  const ckdEpi = calcCKDEPI2021(crea, age, sex);
  const cockcroft = calcGFR(crea, age, w, sex);
  const primaryRenal = ckdEpi ?? cockcroft;

  const estH = calcChumlea(knee, age, sex);
  const wLoss = calcWeightLoss(uw, w, lwks);
  const macros = tdee ? calcMacros(tdee, pp, pc, pl, w) : null;

  const somato = calcSomatotype(
    {
      tri: n(form.fold_triceps),
      sub: n(form.fold_subscapular),
      sup: n(form.fold_supraspinal),
      abd: n(form.fold_abdominal),
      calf: n(form.fold_calf),
    },
    { humerus: n(form.diameter_humerus), femur: n(form.diameter_femur) },
    { arm: n(form.perimeter_arm), calf: n(form.perimeter_calf) },
    h,
    w
  );

  const sarcRisk = calcSarcopeniaRisk(n(form.grip_strength_kg), sex);

  return {
    bmi,
    bmiStatus: bmiSt?.status ?? null,
    bmiColor: bmiSt?.color ?? COLORS.muted,
    idealWeight: ideal ? Math.round(ideal * 10) / 10 : null,
    adjustedWeight: adj,
    bmr,
    bmrCunningham: bmrC,
    tdee,
    adjustedTdee,
    waterLiters: water,
    cvRisk: cv?.risk ?? null,
    cvColor: cv?.color ?? COLORS.muted,
    ict,
    bpStatus: bp?.status ?? null,
    bpColor: bp?.color ?? COLORS.muted,
    fatPercent: faulk?.fatPct ?? null,
    fatMassKg: faulk?.fatMass ?? null,
    leanMassKg: leanMass || null,
    foldSum: faulk?.sigma ?? null,
    gfr: primaryRenal?.gfr ?? null,
    gfrCkdEpi: ckdEpi?.gfr ?? null,
    gfrCockcroft: cockcroft?.gfr ?? null,
    kdigoStage: primaryRenal?.stage ?? null,
    kdigoColor: primaryRenal?.color ?? COLORS.muted,
    estimatedHeight: estH,
    weightLossPct: wLoss?.pct ?? null,
    weightLossRisk: wLoss?.risk ?? null,
    macros,
    macroSum,
    somatotype: somato,
    sarcopeniaRisk: sarcRisk,
  };
}

// ── Formato de Fecha Seguro ─────────────────────────────────
export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--';
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}
