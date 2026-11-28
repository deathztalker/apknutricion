import type { MealSchedule, MealSlotKey } from '../types';

export const INTA_EQUIVALENTS = {
  lacteo_bajo_grasa: { kcal: 70, prot: 7, fat: 0, cho: 10, nombre: 'Lácteo bajo en grasa', ejemplo: 'leche descremada, yogur 0%' },
  lacteo_alto_grasa: { kcal: 110, prot: 7, fat: 6, cho: 10, nombre: 'Lácteo alto en grasa', ejemplo: 'leche entera, yogur entero' },
  carne_baja_grasa: { kcal: 65, prot: 11, fat: 2, cho: 0, nombre: 'Carne magra', ejemplo: 'pechuga, atún al agua, claras' },
  carne_media_grasa: { kcal: 115, prot: 11, fat: 8, cho: 0, nombre: 'Carne semi-grasa', ejemplo: 'huevo entero, pollo con piel' },
  carne_alta_grasa: { kcal: 170, prot: 11, fat: 14, cho: 0, nombre: 'Carne grasa', ejemplo: 'costillar, embutido magro' },
  legumbres: { kcal: 170, prot: 9, fat: 1, cho: 30, nombre: 'Legumbres', ejemplo: 'lentejas, garbanzos, porotos' },
  cereales_sin_grasa: { kcal: 140, prot: 3, fat: 1, cho: 30, nombre: 'Cereal sin grasa', ejemplo: 'arroz, avena, marraqueta, papa' },
  cereales_con_grasa: { kcal: 200, prot: 3, fat: 10, cho: 25, nombre: 'Cereal con grasa', ejemplo: 'galletas, pan de molde, granola' },
  verdura_general: { kcal: 30, prot: 2, fat: 0, cho: 5, nombre: 'Verdura general', ejemplo: 'zanahoria, brócoli, espinaca' },
  verdura_libre: { kcal: 10, prot: 1, fat: 0, cho: 2, nombre: 'Verdura libre', ejemplo: 'lechuga, pepino, apio, tomate' },
  fruta: { kcal: 65, prot: 0, fat: 0, cho: 15, nombre: 'Fruta', ejemplo: 'manzana, naranja, plátano' },
  grasa_sin_cho: { kcal: 180, prot: 0, fat: 20, cho: 0, nombre: 'Grasa sin CHO', ejemplo: 'aceite, mantequilla, palta' },
  grasa_con_cho: { kcal: 200, prot: 5, fat: 15, cho: 10, nombre: 'Grasa con CHO', ejemplo: 'maní, nueces, semillas' },
  azucar: { kcal: 40, prot: 0, fat: 0, cho: 10, nombre: 'Azúcar / dulces', ejemplo: 'azúcar, miel, mermelada' },
} as const;

export type EquivalentKey = keyof typeof INTA_EQUIVALENTS;
export type Porciones = Record<EquivalentKey, number>;

export const INITIAL_PORTIONS: Porciones = {
  lacteo_bajo_grasa: 0,
  lacteo_alto_grasa: 0,
  carne_baja_grasa: 0,
  carne_media_grasa: 0,
  carne_alta_grasa: 0,
  legumbres: 0,
  cereales_sin_grasa: 0,
  cereales_con_grasa: 0,
  verdura_general: 0,
  verdura_libre: 0,
  fruta: 0,
  grasa_sin_cho: 0,
  grasa_con_cho: 0,
  azucar: 0,
};

export interface MealPreset {
  id: string;
  label: string;
  targetKcal: number;
  tag: string;
  portions: Porciones;
}

export const INTA_PRESETS: MealPreset[] = [
  {
    id: '1500',
    label: '1500 kcal',
    targetKcal: 1500,
    tag: 'Hipocalórica',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 2,
      carne_baja_grasa: 4,
      legumbres: 1,
      cereales_sin_grasa: 3,
      verdura_general: 3,
      verdura_libre: 2,
      fruta: 3,
      grasa_sin_cho: 1,
      azucar: 0.5,
    },
  },
  {
    id: 'hipograso',
    label: 'Hipograso',
    targetKcal: 1650,
    tag: 'Bajo Lípidos · Dislipidemia',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 2.5,
      carne_baja_grasa: 5,
      legumbres: 1,
      cereales_sin_grasa: 4,
      verdura_general: 3,
      verdura_libre: 3,
      fruta: 3,
      grasa_sin_cho: 0.5,
    },
  },
  {
    id: '1800',
    label: '1800 kcal',
    targetKcal: 1800,
    tag: 'Balanceada',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 2.5,
      carne_baja_grasa: 4,
      carne_media_grasa: 1,
      legumbres: 1,
      cereales_sin_grasa: 4,
      verdura_general: 3,
      verdura_libre: 2,
      fruta: 3,
      grasa_sin_cho: 1,
      azucar: 1,
    },
  },
  {
    id: '2000',
    label: '2000 kcal',
    targetKcal: 2000,
    tag: 'Normocalórica',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 3,
      carne_baja_grasa: 4,
      carne_media_grasa: 1,
      legumbres: 1,
      cereales_sin_grasa: 4.5,
      verdura_general: 3,
      verdura_libre: 2,
      fruta: 3,
      grasa_sin_cho: 1.5,
      azucar: 1,
    },
  },
  {
    id: '2200',
    label: '2200 kcal',
    targetKcal: 2200,
    tag: 'Activa',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 3,
      carne_baja_grasa: 5,
      carne_media_grasa: 1,
      legumbres: 1,
      cereales_sin_grasa: 5,
      verdura_general: 3,
      verdura_libre: 2,
      fruta: 3,
      grasa_sin_cho: 1.5,
      grasa_con_cho: 0.5,
    },
  },
  {
    id: 'dm2',
    label: 'Control Glicémico',
    targetKcal: 1700,
    tag: 'Sin Azúcar · Fibra',
    portions: {
      ...INITIAL_PORTIONS,
      lacteo_bajo_grasa: 2,
      carne_baja_grasa: 5,
      legumbres: 1,
      cereales_sin_grasa: 3,
      verdura_general: 3,
      verdura_libre: 3,
      fruta: 2,
      grasa_sin_cho: 1.5,
      grasa_con_cho: 0.5,
    },
  },
];

export function computeMealTotals(portions: Partial<Record<string, number>> | undefined) {
  let kcal = 0;
  let prot = 0;
  let cho = 0;
  let fat = 0;
  if (!portions) return { kcal, prot, cho, fat };
  for (const key of Object.keys(INTA_EQUIVALENTS) as EquivalentKey[]) {
    const qty = Number(portions[key] || 0);
    if (!qty || !Number.isFinite(qty)) continue;
    const eq = INTA_EQUIVALENTS[key];
    kcal += eq.kcal * qty;
    prot += eq.prot * qty;
    cho += eq.cho * qty;
    fat += eq.fat * qty;
  }
  return { kcal, prot, cho, fat };
}

export const MEAL_SLOTS: ReadonlyArray<{ key: MealSlotKey; label: string; time: string }> = [
  { key: 'desayuno', label: 'Desayuno', time: '08:00' },
  { key: 'colacion', label: 'Colación', time: '11:00' },
  { key: 'almuerzo', label: 'Almuerzo', time: '13:30' },
  { key: 'once', label: 'Once', time: '17:30' },
  { key: 'cena', label: 'Cena', time: '20:30' },
];

export function createEmptySchedule(): MealSchedule {
  return {
    desayuno: {},
    colacion: {},
    almuerzo: {},
    once: {},
    cena: {},
  };
}

export const EMPTY_SCHEDULE: MealSchedule = createEmptySchedule();

const SLOT_WEIGHTS: Record<EquivalentKey, Partial<Record<MealSlotKey, number>>> = {
  lacteo_bajo_grasa: { desayuno: 0.45, once: 0.45, colacion: 0.1 },
  lacteo_alto_grasa: { desayuno: 0.45, once: 0.45, colacion: 0.1 },
  carne_baja_grasa: { almuerzo: 0.55, cena: 0.45 },
  carne_media_grasa: { almuerzo: 0.55, cena: 0.45 },
  carne_alta_grasa: { almuerzo: 0.6, cena: 0.4 },
  legumbres: { almuerzo: 0.7, cena: 0.3 },
  cereales_sin_grasa: { almuerzo: 0.35, desayuno: 0.25, once: 0.2, cena: 0.2 },
  cereales_con_grasa: { once: 0.5, desayuno: 0.5 },
  verdura_general: { almuerzo: 0.55, cena: 0.45 },
  verdura_libre: { almuerzo: 0.5, cena: 0.5 },
  fruta: { colacion: 0.4, desayuno: 0.3, once: 0.3 },
  grasa_sin_cho: { almuerzo: 0.4, cena: 0.35, desayuno: 0.25 },
  grasa_con_cho: { colacion: 0.5, once: 0.5 },
  azucar: { desayuno: 0.5, once: 0.5 },
};

/** Distributes total daily INTA portions across 5 Chilean meal slots while preserving exact totals. */
export function autoDistributeSchedule(portions: Partial<Record<string, number>>): MealSchedule {
  const schedule = createEmptySchedule();

  for (const key of Object.keys(INTA_EQUIVALENTS) as EquivalentKey[]) {
    const rawTotal = Number(portions[key] || 0);
    if (!Number.isFinite(rawTotal) || rawTotal <= 0) continue;

    const weights = SLOT_WEIGHTS[key] || { almuerzo: 1 };
    const entries = Object.entries(weights) as Array<[MealSlotKey, number]>;
    entries.sort((a, b) => b[1] - a[1]);

    let assignedSum = 0;
    for (const [slotKey, w] of entries) {
      const chunk = Math.floor(rawTotal * w * 2) / 2;
      if (chunk > 0) {
        schedule[slotKey][key] = chunk;
        assignedSum += chunk;
      }
    }

    const remainder = Math.round((rawTotal - assignedSum) * 100) / 100;
    if (remainder > 0) {
      const primarySlot = entries[0][0];
      schedule[primarySlot][key] = Math.round(((schedule[primarySlot][key] || 0) + remainder) * 100) / 100;
    }
  }

  return schedule;
}

export function computeSlotTotals(slotPortions: Partial<Record<string, number>> | undefined) {
  return computeMealTotals(slotPortions);
}

export function computeAssignedTotals(schedule: Partial<MealSchedule> | undefined): Record<string, number> {
  const totals: Record<string, number> = {};
  if (!schedule) return totals;
  for (const slot of MEAL_SLOTS) {
    const slotMap = schedule[slot.key];
    if (!slotMap) continue;
    for (const [key, qty] of Object.entries(slotMap)) {
      const val = Number(qty || 0);
      if (val > 0 && Number.isFinite(val)) {
        totals[key] = Math.round(((totals[key] || 0) + val) * 100) / 100;
      }
    }
  }
  return totals;
}
