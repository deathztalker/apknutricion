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

let passed = 0;
for (const t of tests) {
  await t.fn();
  passed++;
  console.log(`  PASS: ${t.name}`);
}
console.log(`\nALL ${passed} CLINICAL & LOGIC SUITES PASSED.`);
