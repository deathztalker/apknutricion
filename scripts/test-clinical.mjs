import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import Module from 'node:module';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const rootDir = process.cwd();

// In-memory mocks for React Native / Expo runtime modules so we test real app TS files directly in Node
const memoryStorage = new Map();
const mockModules = {
  'react-native': {
    Platform: {
      OS: 'android',
      select: (obj) => obj.android ?? obj.default ?? obj.ios,
    },
  },
  '@react-native-async-storage/async-storage': {
    __esModule: true,
    default: {
      getItem: async (k) => (memoryStorage.has(k) ? memoryStorage.get(k) : null),
      setItem: async (k, v) => { memoryStorage.set(k, v); },
      removeItem: async (k) => { memoryStorage.delete(k); },
    },
  },
  'expo-sharing': { shareAsync: async () => {}, isAvailableAsync: async () => false },
  'expo-print': { printAsync: async () => {}, printToFileAsync: async () => ({ uri: 'file:///tmp/test.pdf' }) },
  'expo-file-system': { documentDirectory: '/tmp/', writeAsStringAsync: async () => {}, readAsStringAsync: async () => '' },
  'expo-document-picker': { getDocumentAsync: async () => ({ canceled: true }) },
};

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (mockModules[request]) return request;
  if (request.startsWith('@/')) {
    const mapped = path.join(rootDir, request.slice(2));
    return origResolve.call(this, mapped, parent, isMain, options);
  }
  return origResolve.call(this, request, parent, isMain, options);
};

for (const [id, exportsObj] of Object.entries(mockModules)) {
  require.cache[id] = {
    id,
    filename: id,
    loaded: true,
    exports: exportsObj,
  };
}

require.extensions['.ts'] = function (mod, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      jsx: ts.JsxEmit.React,
    },
    fileName: filename,
  });
  return mod._compile(outputText, filename);
};

const calc = require(path.join(rootDir, 'lib', 'calculations.ts'));
const ai = require(path.join(rootDir, 'lib', 'ai.ts'));
const dataMod = require(path.join(rootDir, 'lib', 'data.ts'));
const supaMod = require(path.join(rootDir, 'lib', 'supabase.ts'));

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

console.log('Running NutriHorror MINSAL Clinical & Logic Suite...');

test('IMC adult & EMPAM 65+ cutoffs', () => {
  assert.equal(calc.calcBMI(70, 175), 22.9);
  assert.equal(calc.bmiStatus(22.9, 30).status, 'Normal ✓');
  assert.equal(calc.bmiStatus(18.4, 30).status, 'Bajo Peso');
  assert.equal(calc.bmiStatus(27.5, 30).status, 'Sobrepeso');
  assert.equal(calc.bmiStatus(32.0, 30).status, 'Obesidad Grado I');

  // EMPAM Adulto Mayor >= 65
  assert.equal(calc.bmiStatus(22.9, 68).status, 'Enflaquecido / Bajo Peso');
  assert.equal(calc.bmiStatus(23.0, 68).status, 'Normal (EMPAM) ✓');
  assert.equal(calc.bmiStatus(27.9, 68).status, 'Normal (EMPAM) ✓');
  assert.equal(calc.bmiStatus(28.0, 68).status, 'Sobrepeso (EMPAM)');
  assert.equal(calc.bmiStatus(32.0, 68).status, 'Obesidad (EMPAM)');

  // Pediatric
  assert.match(calc.bmiStatus(18, 12).status, /OMS/);
});

test('Waist MINSAL Chile (ENS / PSCV) & ICT cutoffs', () => {
  assert.equal(calc.calcCVRisk(89, 'M').risk, 'Sin riesgo');
  assert.match(calc.calcCVRisk(90, 'M').risk, /Riesgo aumentado/);
  assert.equal(calc.calcCVRisk(102, 'M').risk, 'Riesgo alto');

  assert.equal(calc.calcCVRisk(79, 'F').risk, 'Sin riesgo');
  assert.match(calc.calcCVRisk(80, 'F').risk, /Riesgo aumentado/);
  assert.equal(calc.calcCVRisk(88, 'F').risk, 'Riesgo alto');

  assert.equal(calc.calcICT(85, 170), 0.5);
});

test('CKD-EPI 2021 (MINSAL / KDIGO 2024) & Cockcroft-Gault', () => {
  const fNormal = calc.calcCKDEPI2021(0.7, 35, 'F');
  assert.ok(fNormal && fNormal.gfr >= 90 && fNormal.stage.startsWith('G1'));

  const mModerate = calc.calcCKDEPI2021(1.8, 65, 'M');
  assert.ok(mModerate && mModerate.gfr >= 30 && mModerate.gfr < 45 && mModerate.stage.startsWith('G3b'));

  const severe = calc.calcCKDEPI2021(5.2, 70, 'M');
  assert.ok(severe && severe.gfr < 15 && severe.stage.startsWith('G5'));

  const cg = calc.calcGFR(1.0, 40, 70, 'M');
  assert.equal(cg.gfr, 97.2);
});

test('Mifflin-St Jeor, Cunningham, Lorenz, Adjusted Weight, Water', () => {
  assert.equal(calc.calcBMR(70, 175, 30, 'M'), 1649);
  assert.equal(calc.calcBMR(60, 165, 30, 'F'), 1320);
  assert.equal(calc.calcCunningham(55), 1710);
  assert.equal(calc.calcIdealWeight(172, 'M'), 65);
  assert.equal(calc.calcAdjustedWeight(105, 65), 75);
  assert.equal(calc.calcWater(70, 30), 2.5);
  assert.equal(calc.calcWater(70, 70), 2.1);
});

test('Decimal comma parsing & macro validation in calculateAll', () => {
  const res = calc.calculateAll(
    {
      weight_kg: '72,5',
      height_cm: '170',
      waist_cm: '92',
      activity_factor: '1,55',
      macro_prot_pct: '20',
      macro_cho_pct: '50',
      macro_fat_pct: '30',
      creatinine: '0,9',
    },
    40,
    'M'
  );
  assert.equal(res.bmi, 25.1);
  assert.equal(res.macroSum, 100);
  assert.ok(res.macros && res.macros.protG > 0);
  assert.ok(res.gfrCkdEpi && res.gfrCockcroft);

  const invalidMacros = calc.calculateAll(
    { weight_kg: '70', height_cm: '170', macro_prot_pct: '20', macro_cho_pct: '50', macro_fat_pct: '25' },
    30,
    'M'
  );
  assert.equal(invalidMacros.macroSum, 95);
  assert.equal(invalidMacros.macros, null);
});

test('Faulkner, Heath-Carter with fold_calf & clamping, HOMA-IR, Chumlea, Weight Loss, Sarcopenia', () => {
  const faulk = calc.calcFaulkner(12, 15, 14, 19, 70, 'M');
  assert.equal(faulk.sigma, 60);
  assert.equal(faulk.fatPct, 15.0);

  const somato = calc.calcSomatotype(
    { tri: 10, sub: 12, sup: 11, abd: 16, calf: 9 },
    { humerus: 6.8, femur: 9.6 },
    { arm: 32, calf: 36 },
    175,
    72
  );
  assert.ok(somato && somato.endo >= 0.1 && somato.meso >= 0.1 && somato.ecto >= 0.1);

  assert.equal(calc.calcHOMAIR(90, 8).status, 'Normal ✓');
  assert.equal(calc.calcHOMAIR(115, 18).status, 'Resistencia a la Insulina');
  assert.equal(calc.calcChumlea(50, 70, 'M'), 162.4);
  assert.equal(calc.calcWeightLoss(80, 71, 8).risk, 'Severo 🚨');
  assert.match(calc.calcSarcopeniaRisk(25, 'M'), /Probable Sarcopenia/);
  assert.match(calc.calcSarcopeniaRisk(17, 'F'), /Normal/);
});

test('Chilean RUT validation & formatting (Módulo 11)', () => {
  assert.equal(calc.validateChileanRUT('11.111.111-1'), true);
  assert.equal(calc.validateChileanRUT('111111111'), true);
  assert.equal(calc.validateChileanRUT('11.111.111-2'), false);
  assert.equal(calc.validateChileanRUT('76.086.428-5'), true);
  assert.equal(calc.formatChileanRUT('760864285'), '76.086.428-5');
  assert.equal(calc.validateChileanRUT('0-0'), false);
});

test('Safe dates & birth_date age calculation', () => {
  assert.equal(calc.formatDate(null), '--');
  assert.equal(calc.formatDate('not-a-date'), '--');
  assert.notEqual(calc.formatDate('2026-05-14T12:00:00Z'), '--');
  assert.equal(supaMod.computeAgeFromBirthDate('invalid'), undefined);
  assert.ok(supaMod.computeAgeFromBirthDate('1990-01-15') >= 35);
  assert.ok(supaMod.computeAgeFromBirthDate('15/01/1990') >= 35);
});

test('Rule-based AI alerts & offline Q&A (MINSAL cutoffs)', () => {
  const calcRes = calc.calculateAll(
    { weight_kg: '95', height_cm: '170', waist_cm: '95', systolic_bp: '145', diastolic_bp: '92', creatinine: '1.9', grip_strength_kg: '24' },
    55,
    'M'
  );
  const alerts = ai.generateRuleBasedAlerts(
    { systolic_bp: 145, diastolic_bp: 92, glucose_mg: 132, hba1c: 6.8 },
    calcRes,
    55,
    'M'
  );
  assert.ok(alerts.some((a) => a.title.includes('HTA Grado I')));
  assert.ok(alerts.some((a) => a.title.includes('Criterio DM2')));
  assert.ok(alerts.some((a) => a.title.includes('Obesidad Abdominal')));
  assert.ok(alerts.some((a) => a.title.includes('Probable Sarcopenia')));

  const renalAns = ai.generateOfflineAnswer('Cómo calculo TFG con CKD-EPI KDIGO?');
  assert.match(renalAns, /CKD-EPI 2021/);
  const waistAns = ai.generateOfflineAnswer('Cintura MINSAL riesgo cardiovascular');
  assert.match(waistAns, /<90 cm/);
});

test('Extended AI alerts: diastolic HTA, sex-specific HDL, MNA, VGS', () => {
  const baseCalc = calc.calculateAll({ weight_kg: '65', height_cm: '168' }, 70, 'F');
  const alertsF = ai.generateRuleBasedAlerts(
    { systolic_bp: 128, diastolic_bp: 94, hdl: 46, mna_score: 7.5, vgs_status: 'C' },
    baseCalc,
    70,
    'F'
  );
  assert.ok(alertsF.some((a) => a.title.includes('HTA Grado I')));
  assert.ok(alertsF.some((a) => a.title.includes('HDL Bajo')));
  assert.ok(alertsF.some((a) => a.title.includes('Desnutrición Confirmada (MNA')));
  assert.ok(alertsF.some((a) => a.title.includes('VGS C')));

  const alertsM = ai.generateRuleBasedAlerts({ hdl: 42, mna_score: 10, vgs_status: 'B' }, baseCalc, 40, 'M');
  assert.ok(!alertsM.some((a) => a.title.includes('HDL Bajo'))); // >= 40 for male is OK
  assert.ok(alertsM.some((a) => a.title.includes('Riesgo de Desnutrición (MNA')));
  assert.ok(alertsM.some((a) => a.title.includes('VGS B')));
});

test('Offline Store Backup Merge & Full CRUD Services Roundtrip', async () => {
  const { usePatientStore } = require(path.join(rootDir, 'store', 'patientStore.ts'));

  // Create patient, record, meal plan, lab, lifestyle
  const pRes = await supaMod.patientService.create({
    full_name: 'Camila Test',
    birth_date: '1994-05-10',
    sex: 'F',
    insurance: 'FONASA',
  });
  const pid = pRes.data.id;
  assert.ok(pid && pRes.data.age >= 31);

  const rRes = await supaMod.recordService.create({ patient_id: pid, weight_kg: 62, height_cm: 165, bmi: 22.8 });
  const mRes = await supaMod.mealPlanService.create({ patient_id: pid, title: 'Plan 1800', total_kcal: 1800, portions: { fruta: 2 } });
  const bRes = await supaMod.biochemicalService.create({ patient_id: pid, glucose_mg: 92, hdl: 55 });
  const lRes = await supaMod.lifestyleService.create({ patient_id: pid, sleep_hours: 7.5, training_type: 'FUERZA' });

  assert.equal((await supaMod.recordService.getByPatient(pid)).data.length, 1);
  assert.ok((await supaMod.recordService.getById(rRes.data.id)).data);
  assert.equal((await supaMod.mealPlanService.getByPatient(pid)).data.length, 1);
  assert.equal((await supaMod.biochemicalService.getByPatient(pid)).data.length, 1);
  assert.equal((await supaMod.lifestyleService.getByPatient(pid)).data.length, 1);

  // Backup merge deduplication (duplicate IDs ignored, new IDs added)
  const mergeRes = usePatientStore.getState().restoreBackup(
    {
      patients: [pRes.data, { id: 'p-new', full_name: 'Nuevo Paciente', age: 45, sex: 'M', insurance: 'ISAPRE' }],
      guestRecords: [rRes.data],
      mealPlans: [mRes.data],
      biochemicalRecords: [bRes.data],
      lifestyleRecords: [lRes.data],
    },
    'merge'
  );
  assert.equal(mergeRes.patients, 1);
  assert.equal(mergeRes.records, 0);
  assert.equal((await supaMod.patientService.getAll(undefined, 'Nuevo')).data.length, 1);

  // Update & delete
  await supaMod.patientService.update(pid, { commune: 'Providencia' });
  assert.equal((await supaMod.patientService.getById(pid)).data.commune, 'Providencia');
  await supaMod.patientService.softDelete(pid);
  assert.equal((await supaMod.patientService.getById(pid)).data, null);
  assert.equal((await supaMod.recordService.getByPatient(pid)).data.length, 0);
  assert.equal((await supaMod.mealPlanService.getByPatient(pid)).data.length, 0);
  assert.equal((await supaMod.biochemicalService.getByPatient(pid)).data.length, 0);
  assert.equal((await supaMod.lifestyleService.getByPatient(pid)).data.length, 0);
});

test('CSV escape & parse roundtrip with quotes, commas, empty fields, accents', () => {
  const row = [
    dataMod.csvEscape('p-1'),
    dataMod.csvEscape('Pérez, María José'),
    34,
    dataMod.csvEscape('1992-03-10'),
    dataMod.csvEscape('F'),
    dataMod.csvEscape('FONASA'),
    dataMod.csvEscape(''),
    dataMod.csvEscape('+56912345678'),
    dataMod.csvEscape('Av. "O\'Higgins" 123'),
    dataMod.csvEscape('Ñuñoa'),
    dataMod.csvEscape('Sin alergias'),
  ].join(',');

  const parsed = dataMod.parseCSVLine(row);
  assert.equal(parsed.length, 11);
  assert.equal(parsed[1], 'Pérez, María José');
  assert.equal(parsed[6], '');
  assert.equal(parsed[8], 'Av. "O\'Higgins" 123');
  assert.equal(parsed[9], 'Ñuñoa');
});

const reportsMod = require('../lib/reports.ts');

test('Clinical PDF HTML: A4 layout, SVG bounds, biochemical panel & HTML escaping', () => {
  const patient = {
    full_name: 'Ana <script>alert(1)</script> & "Test"',
    rut: '12.345.678-9',
    sex: 'F',
    age: 42,
    insurance: 'FONASA',
  };
  const record = {
    weight_kg: 68.5,
    height_cm: 162,
    systolic_bp: 122,
    diastolic_bp: 78,
    macro_prot_pct: 22,
    macro_cho_pct: 48,
    macro_fat_pct: 30,
    record_date: '2026-05-10T10:00:00.000Z',
    professional_indications: 'Control lipídico <3 meses> & hidratación.',
  };
  const calc = {
    bmi: 26.1,
    bmiStatus: 'Sobrepeso',
    idealWeight: 57.5,
    adjustedWeight: 60.2,
    fatPercent: 28.4,
    fatMassKg: 19.5,
    leanMassKg: 49.0,
    cvRisk: 'Moderado',
    bpStatus: 'Normal',
    gfr: 96,
    kdigoStage: 'G1',
    sarcopeniaRisk: 'Normal',
    bmr: 1360,
    tdee: 1890,
    waterLiters: 2.4,
    macros: { protG: 104, choG: 227, fatG: 63, protGkg: 1.52, choGkg: 3.31, fatGkg: 0.92 },
  };
  const ai = {
    nutritional_diagnosis: 'Sobrepeso con riesgo cardiometabólico leve.',
    summary: 'Balance energético levemente elevado.',
    alerts: ['Triglicéridos limítrofes'],
    recommendations: ['Aumentar fibra soluble >25g/día'],
    goals: ['Reducir 2 kg en 8 semanas'],
    follow_up: 'Reevaluación en 30 días.',
  };
  const history = [
    { record_date: '2026-05-10T10:00:00Z', weight_kg: 68.5, waist_cm: 84, fat_percent: 28.4 },
    { record_date: '2026-04-10T10:00:00Z', weight_kg: 70.1, waist_cm: 86, fat_percent: 29.8 },
    { record_date: '2026-03-10T10:00:00Z', weight_kg: 72.0, waist_cm: 89, fat_percent: 31.2 },
  ];
  const latestBio = {
    exam_date: '2026-05-08T09:00:00Z',
    glucose_mg: 94,
    hba1c: 5.4,
    total_chol: 192,
    hdl: 55,
    ldl: 112,
    triglycerides: 155,
  };

  const html = reportsMod.buildClinicalReportHTML(patient, record, calc, ai, history, latestBio);

  assert.match(html, /@page\s*\{\s*size:\s*A4;\s*margin:\s*10mm\s+12mm;/);
  assert.match(html, /background-color:\s*#FFFFFF/);
  assert.match(html, /minmax\(0,\s*1fr\)/);
  assert.match(html, /viewBox="0 0 560 160"/);
  assert.ok(html.includes('EVOLUCIÓN COMPARATIVA: CINTURA (CM) Y % MASA GRASA'));
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Invalid Date/);
  assert.ok(!html.includes('<script>alert(1)</script>'), 'Raw <script> tag must be escaped');
  assert.ok(html.includes('&lt;SCRIPT&gt;') || html.includes('&lt;script&gt;'));
  assert.ok(html.includes('Triglicéridos') && html.includes('155'));

  // Verify SVG coordinates lie strictly inside 560x160 viewBox
  for (const m of html.matchAll(/<circle[^>]*cx="([\d.-]+)"[^>]*cy="([\d.-]+)"/g)) {
    const cx = Number(m[1]);
    const cy = Number(m[2]);
    assert.ok(cx >= 0 && cx <= 560, `circle cx out of bounds: ${cx}`);
    assert.ok(cy >= 12 && cy <= 145, `circle cy out of chart bounds: ${cy}`);
  }
  for (const m of html.matchAll(/<text[^>]*x="([\d.-]+)"[^>]*y="([\d.-]+)"/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    assert.ok(x >= 0 && x <= 560, `text x out of bounds: ${x}`);
    assert.ok(y >= 10 && y <= 156, `text y out of bounds: ${y}`);
  }

  // Verify macro segmented bar totals ~100%
  const segMatches = [...html.matchAll(/class="macro-seg [^"]+" style="width:(\d+)%"/g)].map((m) => Number(m[1]));
  assert.equal(segMatches.length, 3);
  assert.equal(segMatches[0] + segMatches[1] + segMatches[2], 100);
});

test('Clinical PDF HTML (sparse/empty edge case): zero undefined/NaN/Invalid Date', () => {
  const html = reportsMod.buildClinicalReportHTML(
    {},
    { record_date: 'not-a-date' },
    { bmiStatus: undefined },
    null,
    [],
    null
  );
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Invalid Date/);
  assert.ok(html.includes('Sin fecha'));
});

test('Meal Plan PDF HTML: A4 print layout, macro bar sums to 100%, and portions table renders', () => {
  const html = reportsMod.buildMealPlanReportHTML(
    { full_name: 'Carlos Muñoz' },
    {
      title: 'Pauta Hipocalórica MINSAL',
      total_kcal: 1800,
      prot_g: 90,
      cho_g: 225,
      fat_g: 60,
      portions: { cereales_sin_grasa: 5, verdura_general: 3, fruta: 2, cero: 0 },
      notes: 'Fraccionar en 4 tiempos de comida.',
      created_at: '2026-05-12T12:00:00Z',
    }
  );
  assert.match(html, /@page\s*\{\s*size:\s*A4;\s*margin:\s*10mm\s+12mm;/);
  assert.match(html, /thead\s*\{\s*display:\s*table-header-group;/);
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Invalid Date/);
  assert.ok(html.includes('Cereal sin grasa'));
  assert.ok(html.includes('1800 kcal'));

  const segMatches = [...html.matchAll(/class="macro-seg [^"]+" style="width:(\d+)%"/g)].map((m) => Number(m[1]));
  assert.equal(segMatches.length, 3);
  assert.equal(segMatches[0] + segMatches[1] + segMatches[2], 100);
});

const mealPresetsMod = require('../lib/mealPresets.ts');
const evolutionMod = require('../lib/evolution.ts');
const remindersMod = require('../lib/reminders.ts');

test('INTA meal presets: Hipograso low-fat + caloric accuracy within ±5%', () => {
  assert.ok(Array.isArray(mealPresetsMod.INTA_PRESETS) && mealPresetsMod.INTA_PRESETS.length >= 6);
  const hipo = mealPresetsMod.INTA_PRESETS.find((p) => p.id === 'hipograso');
  assert.ok(hipo && hipo.label === 'Hipograso');
  const hipoTotals = mealPresetsMod.computeMealTotals(hipo.portions);
  assert.ok((hipoTotals.fat * 9) / hipoTotals.kcal < 0.2, 'Hipograso must keep lipids <20% VCT');

  for (const preset of mealPresetsMod.INTA_PRESETS) {
    const totals = mealPresetsMod.computeMealTotals(preset.portions);
    const diffPct = Math.abs(totals.kcal - preset.targetKcal) / preset.targetKcal;
    assert.ok(
      diffPct <= 0.05,
      `Preset ${preset.id} kcal ${totals.kcal} deviated ${(diffPct * 100).toFixed(1)}% from ${preset.targetKcal}`
    );
    assert.ok(totals.prot > 40 && totals.cho > 100 && totals.fat > 15, `Preset ${preset.id} macros too low`);
  }
});

test('INTA autoDistributeSchedule & Meal Plan PDF meal-time schedule rendering', () => {
  const hipo = mealPresetsMod.INTA_PRESETS.find((p) => p.id === 'hipograso');
  const sched = mealPresetsMod.autoDistributeSchedule(hipo.portions);
  const assigned = mealPresetsMod.computeAssignedTotals(sched);
  for (const [k, qty] of Object.entries(hipo.portions)) {
    if (qty > 0) {
      assert.ok(Math.abs((assigned[k] || 0) - qty) < 1e-6, `Expected exact conservation for ${k}`);
    }
  }
  assert.ok(mealPresetsMod.computeSlotTotals(sched.desayuno).kcal > 100);
  assert.ok(mealPresetsMod.computeSlotTotals(sched.almuerzo).kcal > 200);

  const html = reportsMod.buildMealPlanReportHTML(
    { full_name: 'María Soto' },
    {
      title: 'Pauta Hipograsa',
      total_kcal: 1635,
      prot_g: 98.5,
      cho_g: 230,
      fat_g: 25,
      portions: hipo.portions,
      meal_schedule: sched,
      created_at: '2026-06-01T10:00:00Z',
    }
  );
  assert.doesNotMatch(html, /\bundefined\b|\bNaN\b|Invalid Date/);
  assert.ok(html.includes('PAUTA POR TIEMPOS DE COMIDA'));
  assert.ok(html.includes('Desayuno') && html.includes('Almuerzo') && html.includes('Cena'));
});

test('Evolution module: chronological ordering & comparative deltas (weight, waist, fat%)', () => {
  const recs = [
    { record_date: '2026-06-01T10:00:00Z', weight_kg: 68, waist_cm: 83, fat_percent: 27.5 },
    { record_date: '2026-04-01T10:00:00Z', weight_kg: 72, waist_cm: 88, fat_percent: 30.0 },
    { record_date: '2026-05-01T10:00:00Z', weight_kg: 70, waist_cm: 85.5, fat_percent: 28.8 },
  ];
  const bundle = evolutionMod.extractEvolutionSeries(recs, 8);
  assert.deepEqual(bundle.weight.map((x) => x.value), [72, 70, 68]);
  assert.deepEqual(bundle.waist.map((x) => x.value), [88, 85.5, 83]);
  assert.deepEqual(bundle.fatPercent.map((x) => x.value), [30, 28.8, 27.5]);

  const dw = evolutionMod.computeSeriesDelta(bundle.weight);
  const dc = evolutionMod.computeSeriesDelta(bundle.waist);
  const df = evolutionMod.computeSeriesDelta(bundle.fatPercent);
  assert.equal(dw.delta, -4);
  assert.equal(dc.delta, -5);
  assert.equal(df.delta, -2.5);
});

test('Clinical reminders: KDIGO, PSCV, >30 days overdue & missing control priority', () => {
  const now = new Date('2026-07-15T12:00:00Z');
  const patients = [
    { id: 'p-kdigo', full_name: 'Pedro Renal', age: 62 },
    { id: 'p-pscv', full_name: 'Lucía Presión', age: 54 },
    { id: 'p-late', full_name: 'Sofía Atrasada', age: 40 },
    { id: 'p-none', full_name: 'Diego Nuevo', age: 30 },
    { id: 'p-ok', full_name: 'Elena Al Día', age: 28 },
  ];
  const records = [
    { patient_id: 'p-kdigo', record_date: '2026-07-10T10:00:00Z', kdigo_stage: 'G3b', gfr: 38, systolic_bp: 120, diastolic_bp: 75 },
    { patient_id: 'p-pscv', record_date: '2026-07-12T10:00:00Z', systolic_bp: 148, diastolic_bp: 92, cv_risk: 'Riesgo alto' },
    { patient_id: 'p-late', record_date: '2026-05-01T10:00:00Z', systolic_bp: 118, diastolic_bp: 74 },
    { patient_id: 'p-ok', record_date: '2026-07-05T10:00:00Z', systolic_bp: 115, diastolic_bp: 72, kdigo_stage: 'G1', gfr: 105 },
  ];
  const rems = remindersMod.evaluateClinicalReminders(patients, records, now);
  assert.equal(rems.filter((r) => r.patientId === 'p-ok').length, 0);
  assert.ok(rems.some((r) => r.patientId === 'p-kdigo' && r.kind === 'kdigo' && r.severity === 'danger'));
  assert.ok(rems.some((r) => r.patientId === 'p-pscv' && r.kind === 'pscv' && r.severity === 'danger'));
  assert.ok(rems.some((r) => r.patientId === 'p-late' && r.kind === 'overdue' && r.daysSince > 30));
  assert.ok(rems.some((r) => r.patientId === 'p-none' && r.kind === 'no_record'));
  assert.equal(rems[0].severity, 'danger');
});

let passed = 0;
for (const t of tests) {
  await t.fn();
  passed++;
  console.log(`  PASS: ${t.name}`);
}
console.log(`\nALL ${passed} CLINICAL & LOGIC SUITES PASSED.`);
