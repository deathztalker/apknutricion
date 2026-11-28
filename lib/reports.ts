import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import {
  Patient,
  ClinicalRecord,
  CalculationResult,
  AIAnalysis,
  MealPlan,
  BiochemicalRecord,
} from '../types';
import { extractEvolutionSeries, computeSeriesDelta } from './evolution';
import { MEAL_SLOTS, INTA_EQUIVALENTS, EquivalentKey, computeSlotTotals } from './mealPresets';

function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmt(val: unknown, decimals = 1, fallback = 'N/D'): string {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return fallback;
    if (decimals === 0) return String(Math.round(val));
    const fixed = val.toFixed(decimals);
    return fixed.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  }
  const str = String(val).trim();
  if (!str || str === 'undefined' || str === 'null' || str === 'NaN') return fallback;
  return escapeHtml(str);
}

function fmtDateSafe(value?: string | Date | null): string {
  if (!value) return 'Sin fecha';
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return 'Sin fecha';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function normalizeMacroPct(
  protPctRaw?: number | null,
  choPctRaw?: number | null,
  fatPctRaw?: number | null,
  protG = 0,
  choG = 0,
  fatG = 0
): { protPct: number; choPct: number; fatPct: number } {
  const rawP = Number.isFinite(protPctRaw as number) && (protPctRaw as number) > 0 ? Number(protPctRaw) : 0;
  const rawC = Number.isFinite(choPctRaw as number) && (choPctRaw as number) > 0 ? Number(choPctRaw) : 0;
  const rawF = Number.isFinite(fatPctRaw as number) && (fatPctRaw as number) > 0 ? Number(fatPctRaw) : 0;
  const pctSum = rawP + rawC + rawF;

  let pWeight = rawP;
  let cWeight = rawC;
  let fWeight = rawF;

  if (pctSum <= 0) {
    const kcalP = Math.max(0, protG) * 4;
    const kcalC = Math.max(0, choG) * 4;
    const kcalF = Math.max(0, fatG) * 9;
    const kcalSum = kcalP + kcalC + kcalF;
    if (kcalSum <= 0) {
      return { protPct: 20, choPct: 50, fatPct: 30 };
    }
    pWeight = kcalP;
    cWeight = kcalC;
    fWeight = kcalF;
  }

  const total = pWeight + cWeight + fWeight;
  const protPct = Math.round((pWeight / total) * 100);
  const choPct = Math.round((cWeight / total) * 100);
  const fatPct = Math.max(0, 100 - protPct - choPct);
  return { protPct, choPct, fatPct };
}

function buildMacroBarHtml(protPct: number, choPct: number, fatPct: number): string {
  return `
    <div class="macro-bar-wrap">
      <div class="macro-bar">
        <div class="macro-seg seg-prot" style="width:${protPct}%"></div>
        <div class="macro-seg seg-cho" style="width:${choPct}%"></div>
        <div class="macro-seg seg-fat" style="width:${fatPct}%"></div>
      </div>
      <div class="macro-legend">
        <span><i class="dot seg-prot"></i> Proteínas <strong>${protPct}%</strong></span>
        <span><i class="dot seg-cho"></i> Carbohidratos <strong>${choPct}%</strong></span>
        <span><i class="dot seg-fat"></i> Lípidos <strong>${fatPct}%</strong></span>
      </div>
    </div>
  `;
}

function buildWeightChartSvg(history: ClinicalRecord[]): string {
  const validHistory = history
    .filter((r) => typeof r.weight_kg === 'number' && Number.isFinite(r.weight_kg) && r.weight_kg > 0)
    .slice(0, 10)
    .reverse();

  if (validHistory.length <= 1) return '';

  const width = 560;
  const height = 160;
  const padL = 46;
  const padR = 24;
  const padT = 22;
  const padB = 28;
  const plotW = width - padL - padR; // 490
  const plotH = height - padT - padB; // 110 (Y range 22..132)

  const weights = validHistory.map((r) => r.weight_kg!);
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const padding = Math.max(2, (rawMax - rawMin) * 0.2);
  const minW = Math.max(0, Math.floor(rawMin - padding));
  const maxW = Math.ceil(rawMax + padding);
  const range = maxW - minW || 10;
  const midW = Math.round(((minW + maxW) / 2) * 10) / 10;

  const coords = validHistory.map((r, i) => {
    const x = padL + (i / (validHistory.length - 1)) * plotW;
    const ratio = (r.weight_kg! - minW) / range;
    const y = padT + plotH - ratio * plotH;
    const clampedY = Math.max(padT, Math.min(padT + plotH, y));
    return { x, y: clampedY, weight: r.weight_kg!, dateLabel: fmtDateSafe(r.record_date).slice(0, 5) };
  });

  const linePoints = coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const baselineY = (padT + plotH).toFixed(1);
  const areaPoints = `${coords[0].x.toFixed(1)},${baselineY} ${linePoints} ${coords[coords.length - 1].x.toFixed(1)},${baselineY}`;

  const yTicks = [
    { val: maxW, y: padT },
    { val: midW, y: padT + plotH / 2 },
    { val: minW, y: padT + plotH },
  ];

  const gridLines = yTicks
    .map(
      (t) => `
      <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1" />
      <text x="${(padL - 6).toFixed(1)}" y="${(t.y + 3).toFixed(1)}" fill="#475569" font-size="9" text-anchor="end" font-weight="600">${fmt(t.val, 1)}kg</text>
    `
    )
    .join('');

  const showEvery = validHistory.length > 6 ? 2 : 1;
  const circlesAndLabels = coords
    .map((pt, i) => {
      const labelY = Math.max(12, pt.y - 8);
      const xLabel =
        i % showEvery === 0 || i === coords.length - 1
          ? `<text x="${pt.x.toFixed(1)}" y="150" fill="#475569" font-size="9" text-anchor="middle">${escapeHtml(pt.dateLabel)}</text>`
          : '';
      return `
        <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="4" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5" />
        <text x="${pt.x.toFixed(1)}" y="${labelY.toFixed(1)}" fill="#0F172A" font-size="9.5" text-anchor="middle" font-weight="700">${fmt(pt.weight, 1)}</text>
        ${xLabel}
      `;
    })
    .join('');

  return `
    <div class="section-block">
      <div class="section-label">EVOLUCIÓN PONDERAL HISTÓRICA (KG)</div>
      <div class="chart-card">
        <svg width="100%" height="160" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="${width}" height="${height}" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" />
          ${gridLines}
          <polygon points="${areaPoints}" fill="rgba(220, 38, 38, 0.12)" />
          <polyline points="${linePoints}" fill="none" stroke="#DC2626" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
          ${circlesAndLabels}
        </svg>
      </div>
    </div>`;
}

function buildComparativeCompSvg(history: ClinicalRecord[]): string {
  const { waist, fatPercent } = extractEvolutionSeries(history, 10);
  if (waist.length < 2 && fatPercent.length < 2) return '';

  const width = 560;
  const height = 160;
  const padL = 36;
  const padR = 26;
  const padT = 22;
  const padB = 28;
  const plotW = width - padL - padR; // 498
  const plotH = height - padT - padB; // 110 (Y 22..132)

  const normalizeSeries = (pts: Array<{ label: string; value: number }>, yOffsetText: number, color: string) => {
    if (pts.length < 2) return { polyline: '', nodes: '' };
    const vals = pts.map((p) => p.value);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || 4;
    const coords = pts.map((p, i) => {
      const x = padL + (i / (pts.length - 1)) * plotW;
      const ratio = (p.value - minV) / span;
      const y = Math.max(padT + 4, Math.min(padT + plotH - 4, padT + plotH - ratio * plotH));
      return { x, y, val: p.value, label: p.label };
    });
    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const nodes = coords
      .map((c) => {
        const textY = Math.max(12, Math.min(144, c.y + yOffsetText));
        return `
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.8" fill="${color}" stroke="#FFFFFF" stroke-width="1.5" />
          <text x="${c.x.toFixed(1)}" y="${textY.toFixed(1)}" fill="${color}" font-size="9" text-anchor="middle" font-weight="700">${fmt(c.val, 1)}</text>`;
      })
      .join('');
    return { polyline, nodes, coords };
  };

  const waistNorm = normalizeSeries(waist, -8, '#0284C7');
  const fatNorm = normalizeSeries(fatPercent, 12, '#059669');
  const xSource = waist.length >= fatPercent.length ? waist : fatPercent;
  const xLabels = xSource
    .map((p, i) => {
      if (xSource.length > 6 && i % 2 !== 0 && i !== xSource.length - 1) return '';
      const x = padL + (i / Math.max(1, xSource.length - 1)) * plotW;
      return `<text x="${x.toFixed(1)}" y="150" fill="#475569" font-size="9" text-anchor="middle">${escapeHtml(p.label)}</text>`;
    })
    .join('');

  const waistDelta = computeSeriesDelta(waist);
  const fatDelta = computeSeriesDelta(fatPercent);

  return `
    <div class="section-block">
      <div class="section-label">EVOLUCIÓN COMPARATIVA: CINTURA (CM) Y % MASA GRASA</div>
      <div class="chart-card">
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:6px;font-size:8.5px;color:#334155;">
          ${waist.length >= 2 ? `<span><i class="dot" style="background:#0284C7"></i> Cintura: <strong>${waistDelta ? `${waistDelta.latest} cm (${waistDelta.delta > 0 ? '+' : ''}${waistDelta.delta})` : ''}</strong></span>` : ''}
          ${fatPercent.length >= 2 ? `<span><i class="dot" style="background:#059669"></i> % Grasa: <strong>${fatDelta ? `${fatDelta.latest}% (${fatDelta.delta > 0 ? '+' : ''}${fatDelta.delta})` : ''}</strong></span>` : ''}
        </div>
        <svg width="100%" height="160" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="${width}" height="${height}" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" />
          <line x1="${padL}" y1="30" x2="${width - padR}" y2="30" stroke="#E2E8F0" stroke-width="1" />
          <line x1="${padL}" y1="77" x2="${width - padR}" y2="77" stroke="#E2E8F0" stroke-width="1" />
          <line x1="${padL}" y1="124" x2="${width - padR}" y2="124" stroke="#E2E8F0" stroke-width="1" />
          ${waistNorm.polyline ? `<polyline points="${waistNorm.polyline}" fill="none" stroke="#0284C7" stroke-width="2.2" stroke-linejoin="round" />` : ''}
          ${fatNorm.polyline ? `<polyline points="${fatNorm.polyline}" fill="none" stroke="#059669" stroke-width="2.2" stroke-dasharray="4,3" stroke-linejoin="round" />` : ''}
          ${waistNorm.nodes}
          ${fatNorm.nodes}
          ${xLabels}
        </svg>
      </div>
    </div>`;
}

function buildBiochemicalSection(bio: Partial<BiochemicalRecord> | null): string {
  if (!bio) return '';
  const items: Array<{ label: string; value: number | null | undefined; unit: string }> = [
    { label: 'Glucosa Basal', value: bio.glucose_mg, unit: 'mg/dL' },
    { label: 'Insulina', value: bio.insulin_u, unit: 'µUI/mL' },
    { label: 'HOMA-IR', value: bio.homa_ir, unit: '' },
    { label: 'HbA1c', value: bio.hba1c, unit: '%' },
    { label: 'Colesterol Total', value: bio.total_chol, unit: 'mg/dL' },
    { label: 'HDL', value: bio.hdl, unit: 'mg/dL' },
    { label: 'LDL', value: bio.ldl, unit: 'mg/dL' },
    { label: 'Triglicéridos', value: bio.triglycerides, unit: 'mg/dL' },
    { label: 'Ácido Úrico', value: bio.uric_acid, unit: 'mg/dL' },
    { label: 'TSH', value: bio.tsh, unit: 'uUI/mL' },
    { label: 'Vitamina D', value: bio.vitamin_d, unit: 'ng/mL' },
  ].filter((item) => typeof item.value === 'number' && Number.isFinite(item.value));

  if (items.length === 0) return '';

  const cells = items
    .map(
      (item) => `
      <div class="cell">
        <div class="lbl">${escapeHtml(item.label)}</div>
        <div class="val">${fmt(item.value, 2)}${item.unit ? ` <span class="unit">${escapeHtml(item.unit)}</span>` : ''}</div>
      </div>`
    )
    .join('');

  return `
    <div class="section-block">
      <div class="tag">PERFIL BIOQUÍMICO RECIENTE (${fmtDateSafe(bio.exam_date)})</div>
      <div class="grid-4">
        ${cells}
      </div>
    </div>`;
}

export function buildClinicalReportHTML(
  patient: Partial<Patient>,
  record: Partial<ClinicalRecord>,
  calc: CalculationResult,
  ai: AIAnalysis | null,
  history: ClinicalRecord[] = [],
  latestBio: Partial<BiochemicalRecord> | null = null
): string {
  const protG = Number.isFinite(calc.macros?.protG) ? calc.macros!.protG : 0;
  const choG = Number.isFinite(calc.macros?.choG) ? calc.macros!.choG : 0;
  const fatG = Number.isFinite(calc.macros?.fatG) ? calc.macros!.fatG : 0;

  const { protPct, choPct, fatPct } = normalizeMacroPct(
    record.macro_prot_pct,
    record.macro_cho_pct,
    record.macro_fat_pct,
    protG,
    choG,
    fatG
  );

  const chartSvg = buildWeightChartSvg(history);
  const compChartSvg = buildComparativeCompSvg(history);
  const bioSection = buildBiochemicalSection(latestBio);

  const alertsList = (ai?.alerts ?? []) as Array<string | { title?: string; description?: string }>;
  const alertsHtml = alertsList
    .map((a) => {
      if (typeof a === 'string') return a.trim();
      if (a && typeof a === 'object') {
        return [a.title, a.description].filter(Boolean).join(': ').trim();
      }
      return '';
    })
    .filter((txt) => txt.length > 0)
    .map((txt) => `<li><span class="bullet alert">!</span> ${escapeHtml(txt)}</li>`)
    .join('');

  const recsHtml = (ai?.recommendations || [])
    .filter((r: unknown): r is string => typeof r === 'string' && r.trim().length > 0)
    .map((r) => `<li><span class="bullet">&rsaquo;</span> ${escapeHtml(r)}</li>`)
    .join('');

  const goalsHtml = (ai?.goals || [])
    .filter((g: unknown): g is string => typeof g === 'string' && g.trim().length > 0)
    .map((g) => `<li><span class="bullet ok">&#10003;</span> ${escapeHtml(g)}</li>`)
    .join('');

  const reportId = Math.random().toString(36).slice(2, 10).toUpperCase();
  const patientName = escapeHtml((patient.full_name || 'PACIENTE NO ESPECIFICADO').toUpperCase());
  const genotype =
    patient.sex === 'F' ? 'XX (Femenino)' : patient.sex === 'M' ? 'XY (Masculino)' : 'No especificado';
  const statusTag = escapeHtml((calc.bmiStatus || 'EVALUADO').toUpperCase());
  const evalDate = fmtDateSafe(record.record_date || new Date());

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 10mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      background-color: #FFFFFF;
      color: #0F172A;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 10.5px;
      line-height: 1.45;
    }
    .banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #0B0D14;
      color: #F8FAFC;
      border-bottom: 4px solid #DC2626;
      border-radius: 6px;
      padding: 14px 18px;
      margin-bottom: 14px;
    }
    .title { font-size: 19px; font-weight: 900; letter-spacing: 0.8px; margin: 0; }
    .title span { color: #F43F5E; }
    .sub-id { color: #94A3B8; font-size: 8.5px; margin-top: 3px; letter-spacing: 0.6px; }
    .status-pill {
      background: rgba(244, 63, 94, 0.16);
      border: 1px solid #F43F5E;
      border-radius: 6px;
      padding: 6px 12px;
      text-align: right;
      flex-shrink: 0;
    }
    .status-val { color: #34D399; font-size: 12px; font-weight: 900; }
    .status-lbl { color: #CBD5E1; font-size: 7.5px; letter-spacing: 0.8px; text-transform: uppercase; }

    .section-block { margin-bottom: 12px; page-break-inside: avoid; break-inside: avoid; }
    .tag {
      display: inline-block;
      background: #0B0D14;
      color: #F8FAFC;
      border-left: 4px solid #DC2626;
      font-weight: 800;
      font-size: 8.5px;
      letter-spacing: 0.8px;
      padding: 4px 10px;
      margin-bottom: 6px;
      border-radius: 0 4px 4px 0;
      text-transform: uppercase;
    }
    .section-label { color: #334155; font-size: 8.5px; font-weight: 800; letter-spacing: 0.8px; margin-bottom: 6px; text-transform: uppercase; }

    .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .cell {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-radius: 5px;
      padding: 7px 9px;
      min-width: 0;
    }
    .lbl { color: #475569; font-size: 7.5px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; }
    .val {
      color: #0F172A;
      font-size: 11.5px;
      font-weight: 800;
      margin-top: 2px;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .val.crimson { color: #B91C1C; }
    .val.teal { color: #047857; }
    .val.sky { color: #0369A1; }
    .unit { font-size: 8.5px; font-weight: 600; color: #64748B; }
    .sub { color: #475569; font-size: 8px; margin-top: 2px; overflow-wrap: anywhere; }

    .card {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 10px 12px;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .chart-card {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 8px;
    }

    .macro-bar-wrap { margin-top: 8px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 5px; padding: 8px 10px; }
    .macro-bar { display: flex; width: 100%; height: 10px; border-radius: 999px; overflow: hidden; background: #E2E8F0; }
    .macro-seg { height: 100%; }
    .seg-prot { background: #DB2777; }
    .seg-cho { background: #0284C7; }
    .seg-fat { background: #D97706; }
    .macro-legend { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 6px; font-size: 8.5px; color: #334155; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }

    .ai-heading { font-size: 9.5px; font-weight: 800; letter-spacing: 0.6px; margin: 9px 0 3px; text-transform: uppercase; color: #0F172A; }
    .ai-heading:first-child { margin-top: 0; }
    .ai-heading.accent-crimson { color: #B91C1C; }
    .ai-heading.accent-sky { color: #0369A1; }
    .ai-heading.accent-teal { color: #047857; }
    .ai-heading.accent-amber { color: #B45309; }
    ul.clean { list-style: none; padding: 0; margin: 3px 0 0; }
    ul.clean li { margin-bottom: 4px; color: #1E293B; }
    .bullet { color: #0284C7; font-weight: 900; margin-right: 4px; }
    .bullet.alert { color: #DC2626; }
    .bullet.ok { color: #059669; }

    .signature {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1.5px solid #CBD5E1;
      padding-top: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-meta { color: #64748B; font-size: 8px; }
    .sig-right { text-align: right; }
    .sig-name { font-size: 11px; font-weight: 900; color: #0F172A; }
    .sig-role { font-size: 8px; color: #475569; letter-spacing: 0.6px; text-transform: uppercase; }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <h1 class="title">INFORME CLÍNICO <span>NUTRICIONAL</span></h1>
      <div class="sub-id">FOLIO ${reportId} · MEOW CLUB · PROTOCOLO MINSAL CHILE</div>
    </div>
    <div class="status-pill">
      <div class="status-val">${statusTag}</div>
      <div class="status-lbl">DIAGNÓSTICO IMC</div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">IDENTIDAD DEL PACIENTE</div>
    <div class="grid-4">
      <div class="cell"><div class="lbl">NOMBRE COMPLETO</div><div class="val">${patientName}</div></div>
      <div class="cell"><div class="lbl">RUT / PREVISIÓN</div><div class="val">${fmt(patient.rut, 0, 'Sin RUT')}</div><div class="sub">${fmt(patient.insurance, 0, 'FONASA')}</div></div>
      <div class="cell"><div class="lbl">SEXO / EDAD</div><div class="val">${genotype}</div><div class="sub">${fmt(patient.age, 0, '--')} años</div></div>
      <div class="cell"><div class="lbl">FECHA EVALUACIÓN</div><div class="val">${evalDate}</div></div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">TELEMETRÍA ANTROPOMÉTRICA</div>
    <div class="grid-4">
      <div class="cell"><div class="lbl">PESO ACTUAL</div><div class="val">${fmt(record.weight_kg, 1)} <span class="unit">kg</span></div></div>
      <div class="cell"><div class="lbl">ESTATURA</div><div class="val">${fmt(record.height_cm, 1)} <span class="unit">cm</span></div></div>
      <div class="cell"><div class="lbl">IMC</div><div class="val crimson">${fmt(calc.bmi, 1)}</div><div class="sub">${escapeHtml(calc.bmiStatus || '')}</div></div>
      <div class="cell"><div class="lbl">PESO IDEAL${calc.adjustedWeight ? ' / AJUST.' : ''}</div><div class="val">${fmt(calc.idealWeight, 1)} <span class="unit">kg</span>${calc.adjustedWeight ? ` (${fmt(calc.adjustedWeight, 1)})` : ''}</div></div>
      <div class="cell"><div class="lbl">% MASA GRASA</div><div class="val">${calc.fatPercent != null ? `${fmt(calc.fatPercent, 1)}%` : 'N/D'}</div></div>
      <div class="cell"><div class="lbl">MASA GRASA</div><div class="val">${fmt(calc.fatMassKg, 1)} <span class="unit">kg</span></div></div>
      <div class="cell"><div class="lbl">MASA MAGRA</div><div class="val">${fmt(calc.leanMassKg, 1)} <span class="unit">kg</span></div></div>
      <div class="cell"><div class="lbl">RIESGO CARDIOMET.</div><div class="val crimson">${escapeHtml(calc.cvRisk || 'N/D')}</div></div>
    </div>
  </div>

  ${chartSvg}
  ${compChartSvg}

  <div class="section-block">
    <div class="tag">VALORACIÓN CLÍNICA Y FUNCIONAL</div>
    <div class="grid-3">
      <div class="cell">
        <div class="lbl">PRESIÓN ARTERIAL</div>
        <div class="val">${fmt(record.systolic_bp, 0, '--')}/${fmt(record.diastolic_bp, 0, '--')} <span class="unit">mmHg</span></div>
        <div class="sub">${escapeHtml(calc.bpStatus || 'Sin registro')}</div>
      </div>
      <div class="cell">
        <div class="lbl">FUNCIÓN RENAL (CKD-EPI 2021)</div>
        <div class="val">${fmt(calc.gfr, 0, 'N/D')} <span class="unit">mL/min/1.73m²</span></div>
        <div class="sub">KDIGO: ${escapeHtml(calc.kdigoStage || '--')}${calc.gfrCockcroft != null ? ` · C-G: ${fmt(calc.gfrCockcroft, 0)} mL/min` : ''}</div>
      </div>
      <div class="cell">
        <div class="lbl">DINAMOMETRÍA &amp; CRIBADO</div>
        <div class="val">${fmt(record.grip_strength_kg, 1, '--')} <span class="unit">kg (Grip)</span></div>
        <div class="sub">${escapeHtml(calc.sarcopeniaRisk || 'Sin evaluación')}${record.mna_score != null ? ` · MNA ${fmt(record.mna_score, 0)}` : ''}${record.vgs_status ? ` · VGS ${escapeHtml(record.vgs_status)}` : ''}</div>
      </div>
    </div>
  </div>

  ${bioSection}

  <div class="section-block">
    <div class="tag">REQUERIMIENTO ENERGÉTICO Y MACRONUTRIENTES</div>
    <div class="grid-3">
      <div class="cell">
        <div class="lbl">PROTEÍNAS</div>
        <div class="val">${fmt(protG, 0)} g (${protPct}%)</div>
        <div class="sub">${fmt(calc.macros?.protGkg, 2, '0')} g/kg</div>
      </div>
      <div class="cell">
        <div class="lbl">CARBOHIDRATOS</div>
        <div class="val">${fmt(choG, 0)} g (${choPct}%)</div>
        <div class="sub">${fmt(calc.macros?.choGkg, 2, '0')} g/kg</div>
      </div>
      <div class="cell">
        <div class="lbl">LÍPIDOS</div>
        <div class="val">${fmt(fatG, 0)} g (${fatPct}%)</div>
        <div class="sub">${fmt(calc.macros?.fatGkg, 2, '0')} g/kg</div>
      </div>
      <div class="cell"><div class="lbl">TASA METABÓLICA BASAL (TMB)</div><div class="val">${fmt(calc.bmr, 0, '--')} <span class="unit">kcal</span></div></div>
      <div class="cell"><div class="lbl">VALOR CALÓRICO TOTAL (VCT)</div><div class="val teal">${fmt(calc.tdee, 0, '--')} <span class="unit">kcal</span></div></div>
      <div class="cell"><div class="lbl">HIDRATACIÓN SUGERIDA</div><div class="val sky">${fmt(calc.waterLiters, 2, '--')} <span class="unit">L/día</span></div></div>
    </div>
    ${buildMacroBarHtml(protPct, choPct, fatPct)}
  </div>

  <div class="section-block">
    <div class="tag">SÍNTESIS CLÍNICA Y PLAN DE INTERVENCIÓN</div>
    <div class="card">
      ${
        ai
          ? `
            <div class="ai-heading accent-sky">Diagnóstico Nutricional Integrado</div>
            <div>${escapeHtml(ai.nutritional_diagnosis || 'Evaluación de rutina.')}</div>
            <div class="ai-heading accent-crimson">Interpretación Fisiopatológica</div>
            <div>${escapeHtml(ai.summary || 'Sin observaciones adicionales.')}</div>
            ${alertsHtml ? `<div class="ai-heading accent-crimson">Alertas Clínicas Prioritarias</div><ul class="clean">${alertsHtml}</ul>` : ''}
            ${recsHtml ? `<div class="ai-heading accent-teal">Estrategia Terapéutica</div><ul class="clean">${recsHtml}</ul>` : ''}
            ${goalsHtml ? `<div class="ai-heading accent-amber">Metas SMART</div><ul class="clean">${goalsHtml}</ul>` : ''}
            ${ai.follow_up ? `<div class="ai-heading accent-sky">Control y Seguimiento</div><div>${escapeHtml(ai.follow_up)}</div>` : ''}
          `
          : `<div>Análisis asistido no generado para esta ficha clínica.</div>`
      }
    </div>
  </div>

  ${
    record.professional_indications
      ? `<div class="section-block">
          <div class="tag">INDICACIONES PROFESIONALES</div>
          <div class="card">${escapeHtml(record.professional_indications)}</div>
        </div>`
      : ''
  }

  <div class="signature">
    <div class="sig-meta">
      <div>Documento confidencial · Uso clínico nutricional MINSAL Chile</div>
      <div>Emitido el ${fmtDateSafe(new Date())}</div>
    </div>
    <div class="sig-right">
      <div class="sig-name">CAMILA OLIVARES ARCE</div>
      <div class="sig-role">Nutricionista Clínica · Registro Nacional de Prestadores</div>
    </div>
  </div>
</body>
</html>`;
}

export async function generateClinicalReport(
  patient: Partial<Patient>,
  record: Partial<ClinicalRecord>,
  calc: CalculationResult,
  ai: AIAnalysis | null,
  history: ClinicalRecord[] = [],
  latestBio: Partial<BiochemicalRecord> | null = null
) {
  const html = buildClinicalReportHTML(patient, record, calc, ai, history, latestBio);

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return true;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  const safeName = (patient.full_name || 'Paciente').replace(/[^a-zA-Z0-9_-]/g, '_');

  if (canShare) {
    await Sharing.shareAsync(uri, {
      UTI: '.pdf',
      mimeType: 'application/pdf',
      dialogTitle: `Reporte_${safeName}.pdf`,
    });
  } else {
    await Print.printAsync({ uri });
  }
  return true;
}

const PORTION_LABELS: Record<string, { name: string; example: string }> = {
  lacteo_bajo_grasa: { name: 'Lácteo bajo en grasa', example: 'Leche descremada, yogur 0%' },
  lacteo_alto_grasa: { name: 'Lácteo alto en grasa', example: 'Leche entera, yogur entero' },
  carne_baja_grasa: { name: 'Carne magra / bajas grasas', example: 'Pechuga de pollo, atún al agua, claras' },
  carne_media_grasa: { name: 'Carne semi-grasa', example: 'Huevo entero, pollo con piel' },
  carne_alta_grasa: { name: 'Carne alta en grasa', example: 'Cortes grasos, embutidos' },
  legumbres: { name: 'Legumbres', example: 'Lentejas, garbanzos, porotos' },
  cereales_sin_grasa: { name: 'Cereal sin grasa', example: 'Arroz, avena, marraqueta, papa' },
  cereales_con_grasa: { name: 'Cereal con grasa', example: 'Pan de molde, galletas, granola' },
  verdura_general: { name: 'Verdura general', example: 'Zanahoria, brócoli, espinaca' },
  verdura_libre: { name: 'Verdura libre', example: 'Lechuga, pepino, apio, tomate' },
  fruta: { name: 'Fruta', example: 'Manzana, naranja, plátano' },
  grasa_sin_cho: { name: 'Grasa sin CHO', example: 'Aceite vegetal, palta, aceitunas' },
  grasa_con_cho: { name: 'Grasa con CHO', example: 'Maní, nueces, almendras, semillas' },
  azucar: { name: 'Azúcar / dulces', example: 'Azúcar, miel, mermelada' },
};

export function buildMealPlanReportHTML(patient: Partial<Patient>, plan: Partial<MealPlan>): string {
  const rawKcal = plan.total_kcal ?? plan.kcal_target ?? 0;
  const rawProt = plan.prot_g ?? plan.protein_target ?? 0;
  const rawCho = plan.cho_g ?? plan.cho_target ?? 0;
  const rawFat = plan.fat_g ?? plan.fat_target ?? 0;

  const totalKcal = Number.isFinite(rawKcal) ? rawKcal : 0;
  const protG = Number.isFinite(rawProt) ? rawProt : 0;
  const choG = Number.isFinite(rawCho) ? rawCho : 0;
  const fatG = Number.isFinite(rawFat) ? rawFat : 0;

  const { protPct, choPct, fatPct } = normalizeMacroPct(undefined, undefined, undefined, protG, choG, fatG);

  const portionRows = Object.entries(plan.portions || {})
    .filter(([, count]) => typeof count === 'number' && Number.isFinite(count) && count > 0)
    .map(([key, count], idx) => {
      const meta = PORTION_LABELS[key] || {
        name: key.replace(/_/g, ' ').toUpperCase(),
        example: 'Porción de intercambio INTA',
      };
      const rowClass = idx % 2 === 1 ? ' class="alt"' : '';
      return `
        <tr${rowClass}>
          <td><strong>${escapeHtml(meta.name)}</strong><br/><span class="sub">${escapeHtml(meta.example)}</span></td>
          <td class="num">${fmt(count, 1)}</td>
        </tr>`;
    })
    .join('');

  const planDate = fmtDateSafe(plan.created_at || new Date());
  const patientName = escapeHtml((patient.full_name || 'PACIENTE').toUpperCase());

  const scheduleRows = MEAL_SLOTS.map((slot, idx) => {
    const slotMap = plan.meal_schedule?.[slot.key];
    if (!slotMap) return '';
    const entries = Object.entries(slotMap).filter(([, qty]) => typeof qty === 'number' && Number.isFinite(qty) && qty > 0);
    if (entries.length === 0) return '';
    const slotKcal = Math.round(computeSlotTotals(slotMap).kcal);
    const desc = entries
      .map(([k, q]) => {
        const eqMeta = INTA_EQUIVALENTS[k as EquivalentKey];
        const labelMeta = PORTION_LABELS[k];
        const name = eqMeta?.nombre || labelMeta?.name || k;
        return `<strong>${fmt(q, 1)}</strong> ${escapeHtml(name)}`;
      })
      .join(' · ');
    const rowClass = idx % 2 === 1 ? ' class="alt"' : '';
    return `
      <tr${rowClass}>
        <td><strong>${escapeHtml(slot.label)}</strong><br/><span class="sub">${escapeHtml(slot.time)} hrs</span></td>
        <td>${desc}</td>
        <td class="num">${slotKcal} kcal</td>
      </tr>`;
  })
    .filter(Boolean)
    .join('');

  const scheduleSectionHtml = scheduleRows
    ? `
      <div style="margin-top:16px;page-break-inside:avoid;break-inside:avoid;">
        <div style="background:#0B0D14;color:#F8FAFC;border-left:4px solid #059669;padding:4px 10px;font-size:8.5px;font-weight:800;letter-spacing:0.8px;margin-bottom:6px;display:inline-block;border-radius:0 4px 4px 0;">PAUTA POR TIEMPOS DE COMIDA</div>
        <table>
          <thead>
            <tr><th style="width:120px">Tiempo</th><th>Porciones Asignadas</th><th style="text-align:right;width:90px">Aporte</th></tr>
          </thead>
          <tbody>
            ${scheduleRows}
          </tbody>
        </table>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 10mm 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #0F172A;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 10.5px;
      line-height: 1.45;
    }
    .banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #0B0D14;
      color: #F8FAFC;
      border-bottom: 4px solid #DB2777;
      border-radius: 6px;
      padding: 14px 18px;
      margin-bottom: 14px;
    }
    .title { font-size: 19px; font-weight: 900; margin: 0; letter-spacing: 0.6px; }
    .title span { color: #F472B6; }
    .sub-id { color: #CBD5E1; font-size: 8.5px; margin-top: 3px; }
    .kpi-head { text-align: right; flex-shrink: 0; }
    .kpi-kcal { color: #34D399; font-weight: 900; font-size: 16px; }
    .kpi-date { color: #94A3B8; font-size: 8.5px; margin-top: 2px; }

    .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 10px; }
    .cell { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 5px; padding: 9px 10px; min-width: 0; }
    .lbl { color: #475569; font-size: 7.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    .val { font-size: 13px; font-weight: 900; margin-top: 2px; color: #0F172A; overflow-wrap: anywhere; }

    .macro-bar-wrap { margin-bottom: 14px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 5px; padding: 8px 10px; }
    .macro-bar { display: flex; width: 100%; height: 10px; border-radius: 999px; overflow: hidden; background: #E2E8F0; }
    .macro-seg { height: 100%; }
    .seg-prot { background: #DB2777; }
    .seg-cho { background: #0284C7; }
    .seg-fat { background: #D97706; }
    .macro-legend { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 6px; font-size: 8.5px; color: #334155; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; vertical-align: middle; }

    table { width: 100%; border-collapse: collapse; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 6px; overflow: hidden; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; break-inside: avoid; }
    th { background: #0B0D14; color: #F8FAFC; text-align: left; padding: 8px 10px; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.8px; border-bottom: 2px solid #DB2777; }
    td { padding: 7px 10px; border-bottom: 1px solid #E2E8F0; color: #0F172A; }
    tr.alt td { background: #F8FAFC; }
    td.num { text-align: right; font-weight: 900; font-size: 12.5px; color: #047857; width: 100px; }
    .sub { color: #475569; font-size: 8.5px; }

    .signature {
      margin-top: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1.5px solid #CBD5E1;
      padding-top: 10px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sig-meta { color: #64748B; font-size: 8px; }
    .sig-right { text-align: right; }
    .sig-name { font-size: 11px; font-weight: 900; color: #0F172A; }
    .sig-role { font-size: 8px; color: #475569; text-transform: uppercase; letter-spacing: 0.6px; }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <h1 class="title">PLAN <span>ALIMENTARIO</span></h1>
      <div class="sub-id">${escapeHtml(plan.title || 'Porciones de Intercambio INTA')} · ${patientName}</div>
    </div>
    <div class="kpi-head">
      <div class="kpi-kcal">${fmt(totalKcal, 0)} kcal</div>
      <div class="kpi-date">${planDate}</div>
    </div>
  </div>

  <div class="grid-4">
    <div class="cell"><div class="lbl">CALORÍAS TOTALES</div><div class="val" style="color:#047857">${fmt(totalKcal, 0)} kcal</div></div>
    <div class="cell"><div class="lbl">PROTEÍNAS</div><div class="val" style="color:#DB2777">${fmt(protG, 0)} g (${protPct}%)</div></div>
    <div class="cell"><div class="lbl">CARBOHIDRATOS</div><div class="val" style="color:#0284C7">${fmt(choG, 0)} g (${choPct}%)</div></div>
    <div class="cell"><div class="lbl">LÍPIDOS</div><div class="val" style="color:#D97706">${fmt(fatG, 0)} g (${fatPct}%)</div></div>
  </div>

  ${buildMacroBarHtml(protPct, choPct, fatPct)}

  <table>
    <thead>
      <tr><th>Grupo de Alimento (Sistema INTA)</th><th style="text-align:right">Porciones / Día</th></tr>
    </thead>
    <tbody>
      ${portionRows || '<tr><td colspan="2">Sin porciones asignadas.</td></tr>'}
    </tbody>
  </table>

  ${scheduleSectionHtml}

  ${plan.notes ? `<div class="cell" style="margin-top:12px"><div class="lbl">OBSERVACIONES Y DISTRIBUCIÓN HORARIA</div><div style="margin-top:4px;overflow-wrap:anywhere">${escapeHtml(plan.notes)}</div></div>` : ''}

  <div class="signature">
    <div class="sig-meta">
      <div>Pauta nutricional personalizada · Porciones de Intercambio INTA</div>
      <div>Emitido el ${fmtDateSafe(new Date())}</div>
    </div>
    <div class="sig-right">
      <div class="sig-name">CAMILA OLIVARES ARCE</div>
      <div class="sig-role">Nutricionista Clínica · Protocolo NutriHorror MINSAL</div>
    </div>
  </div>
</body>
</html>`;
}

export async function generateMealPlanReport(patient: Partial<Patient>, plan: Partial<MealPlan>) {
  const html = buildMealPlanReportHTML(patient, plan);

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return true;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  const safeName = (patient.full_name || 'Paciente').replace(/[^a-zA-Z0-9_-]/g, '_');

  if (canShare) {
    await Sharing.shareAsync(uri, {
      UTI: '.pdf',
      mimeType: 'application/pdf',
      dialogTitle: `Plan_${safeName}.pdf`,
    });
  } else {
    await Print.printAsync({ uri });
  }
  return true;
}
