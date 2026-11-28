import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Patient, ClinicalRecord, CalculationResult, AIAnalysis, MealPlan } from '../types';
import { COLORS } from '../constants/theme';

function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function generateClinicalReport(
  patient: Partial<Patient>,
  record: Partial<ClinicalRecord>,
  calc: CalculationResult,
  ai: AIAnalysis | null,
  history: ClinicalRecord[] = []
) {
  const p = calc.macros?.protG || 0;
  const c = calc.macros?.choG || 0;
  const f = calc.macros?.fatG || 0;

  const validHistory = history
    .filter((r) => typeof r.weight_kg === 'number' && isFinite(r.weight_kg) && r.weight_kg > 0)
    .slice(0, 10)
    .reverse();

  let chartSvg = '';
  if (validHistory.length > 1) {
    const weights = validHistory.map((r) => r.weight_kg!);
    const minW = Math.min(...weights) - 5;
    const maxW = Math.max(...weights) + 5;
    const range = maxW - minW || 10;

    const points = validHistory
      .map((r, i) => {
        const x = (i / (validHistory.length - 1)) * 480 + 25;
        const y = 100 - ((r.weight_kg! - minW) / range) * 80;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const circles = validHistory
      .map((r, i) => {
        const x = (i / (validHistory.length - 1)) * 480 + 25;
        const y = 100 - ((r.weight_kg! - minW) / range) * 80;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${COLORS.crimson}" />
          <text x="${x.toFixed(1)}" y="${(y - 10).toFixed(1)}" fill="#ffffff" font-size="10" text-anchor="middle" font-weight="700">${r.weight_kg}kg</text>`;
      })
      .join('');

    chartSvg = `
      <div class="section-block">
        <div class="section-label">EVOLUCIÓN PONDERAL HISTÓRICA</div>
        <div class="card">
          <svg width="100%" height="130" viewBox="0 0 530 130" xmlns="http://www.w3.org/2000/svg">
            <rect x="0" y="0" width="530" height="130" fill="#050508" stroke="#222230" stroke-width="1" />
            <line x1="0" y1="25" x2="530" y2="25" stroke="#1b1b26" stroke-width="1" />
            <line x1="0" y1="65" x2="530" y2="65" stroke="#1b1b26" stroke-width="1" />
            <line x1="0" y1="105" x2="530" y2="105" stroke="#1b1b26" stroke-width="1" />
            <polyline points="${points}" fill="none" stroke="${COLORS.poison}" stroke-width="3" />
            ${circles}
          </svg>
        </div>
      </div>`;
  }

  const recsHtml = (ai?.recommendations || [])
    .map((r) => `<li><span class="bullet">&gt;</span> ${escapeHtml(r)}</li>`)
    .join('');

  const goalsHtml = (ai?.goals || [])
    .map((g) => `<li><span class="bullet neon">✓</span> ${escapeHtml(g)}</li>`)
    .join('');

  const reportId = Math.random().toString(36).slice(2, 11).toUpperCase();
  const patientName = escapeHtml((patient.full_name || 'Anónimo').toUpperCase());
  const genotype = patient.sex === 'F' ? 'XX (FEMENINO)' : patient.sex === 'M' ? 'XY (MASCULINO)' : 'NO ESPECIFICADO';
  const statusTag = escapeHtml((calc.bmiStatus?.split(' ')[0] || 'ESTABLE').toUpperCase());

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 20px;
      background-color: #050508;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 11px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #222230;
      padding-bottom: 14px;
      margin-bottom: 16px;
    }
    .title { font-size: 24px; font-weight: 900; letter-spacing: 1.5px; margin: 0; }
    .title span { color: ${COLORS.crimson}; }
    .sub-id { color: #94a3b8; font-size: 9px; margin-top: 4px; letter-spacing: 1px; }
    .status-box { border-left: 2px solid #333; padding-left: 14px; text-align: right; }
    .status-val { color: ${COLORS.poison}; font-size: 16px; font-weight: 900; }
    .status-lbl { color: #64748b; font-size: 8px; letter-spacing: 1px; }

    .section-block { margin-bottom: 14px; page-break-inside: avoid; }
    .tag {
      display: inline-block;
      background: ${COLORS.crimson};
      color: #ffffff;
      font-weight: 800;
      font-size: 9px;
      letter-spacing: 1px;
      padding: 4px 10px;
      margin-bottom: 6px;
    }
    .section-label { color: #cbd5e1; font-size: 9px; font-weight: 800; letter-spacing: 1px; margin-bottom: 6px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .cell {
      background: #0d0d14;
      border: 1px solid #2a2a38;
      padding: 8px 10px;
    }
    .lbl { color: #94a3b8; font-size: 8px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; }
    .val { color: #ffffff; font-size: 12px; font-weight: 800; margin-top: 2px; }
    .val.crimson { color: ${COLORS.crimson}; }
    .val.poison { color: ${COLORS.poison}; }
    .val.sky { color: ${COLORS.sky}; }
    .sub { color: #94a3b8; font-size: 8.5px; margin-top: 2px; }

    .card {
      background: #0d0d14;
      border: 1px solid #2a2a38;
      padding: 12px 14px;
    }
    .ai-heading { font-size: 11px; font-weight: 900; letter-spacing: 1px; margin: 10px 0 4px; }
    .ai-heading:first-child { margin-top: 0; }
    .sky-txt { color: ${COLORS.sky}; }
    .purple-txt { color: ${COLORS.purple}; }
    .poison-txt { color: ${COLORS.poison}; }
    .gold-txt { color: ${COLORS.gold}; }
    ul.clean { list-style: none; padding: 0; margin: 4px 0 0; }
    ul.clean li { margin-bottom: 5px; color: #e2e8f0; }
    .bullet { color: ${COLORS.poison}; font-weight: 900; margin-right: 4px; }
    .bullet.neon { color: ${COLORS.neon}; }

    .signature {
      margin-top: 24px;
      text-align: right;
      border-top: 1px solid #222230;
      padding-top: 12px;
      page-break-inside: avoid;
    }
    .sig-name { font-size: 12px; font-weight: 900; color: #ffffff; }
    .sig-role { font-size: 8.5px; color: #94a3b8; letter-spacing: 1px; }
    .footer {
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      color: #64748b;
      font-size: 8px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">DOSSIER <span>METABÓLICO</span></h1>
      <div class="sub-id">NÚCLEO_ID: ${reportId} | REPORTE CLÍNICO NUTRIHORROR</div>
    </div>
    <div class="status-box">
      <div class="status-val">${statusTag}</div>
      <div class="status-lbl">STATUS BIOMÉTRICO</div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">IDENTIDAD DEL SUJETO</div>
    <div class="grid-4">
      <div class="cell"><div class="lbl">SUJETO</div><div class="val">${patientName}</div></div>
      <div class="cell"><div class="lbl">GENOTIPO</div><div class="val">${genotype}</div></div>
      <div class="cell"><div class="lbl">EDAD</div><div class="val">${patient.age ?? '--'} AÑOS</div></div>
      <div class="cell"><div class="lbl">FECHA</div><div class="val">${new Date().toLocaleDateString('es-CL')}</div></div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">TELEMETRÍA CORPORAL AVANZADA</div>
    <div class="grid-4">
      <div class="cell"><div class="lbl">MASA TOTAL</div><div class="val">${record.weight_kg ?? 'N/A'} KG</div></div>
      <div class="cell"><div class="lbl">ESTATURA</div><div class="val">${record.height_cm ?? 'N/A'} CM</div></div>
      <div class="cell"><div class="lbl">ÍNDICE IMC</div><div class="val crimson">${calc.bmi ?? 'N/A'}</div></div>
      <div class="cell"><div class="lbl">PESO IDEAL${calc.adjustedWeight ? ' / AJUSTADO' : ''}</div><div class="val">${calc.idealWeight ?? 'N/A'} KG${calc.adjustedWeight ? ` (${calc.adjustedWeight})` : ''}</div></div>
      <div class="cell"><div class="lbl">ADIPOSIDAD %</div><div class="val">${calc.fatPercent != null ? `${calc.fatPercent}%` : 'N/A'}</div></div>
      <div class="cell"><div class="lbl">TEJIDO GRASO</div><div class="val">${calc.fatMassKg ?? 'N/A'} KG</div></div>
      <div class="cell"><div class="lbl">TEJIDO MAGRO</div><div class="val">${calc.leanMassKg ?? 'N/A'} KG</div></div>
      <div class="cell"><div class="lbl">RIESGO CV</div><div class="val crimson">${escapeHtml(calc.cvRisk || 'N/A')}</div></div>
    </div>
  </div>

  ${chartSvg}

  <div class="section-block">
    <div class="grid-3">
      <div class="cell">
        <div class="lbl">HEMODINÁMICA</div>
        <div class="val">${record.systolic_bp || '--'}/${record.diastolic_bp || '--'} mmHg</div>
        <div class="sub">${escapeHtml(calc.bpStatus || 'Sin Registro')}</div>
      </div>
      <div class="cell">
        <div class="lbl">FILTRACIÓN RENAL (CKD-EPI 2021)</div>
        <div class="val">${calc.gfr ?? 'N/A'} mL/min/1.73m²</div>
        <div class="sub">KDIGO: ${escapeHtml(calc.kdigoStage || '--')}${calc.gfrCockcroft != null ? ` · C-G: ${calc.gfrCockcroft} mL/min` : ''}</div>
      </div>
      <div class="cell">
        <div class="lbl">CAPACIDAD FUNCIONAL &amp; CRIBADO</div>
        <div class="val">${record.grip_strength_kg ?? '--'} KG (GRIP)</div>
        <div class="sub">${escapeHtml(calc.sarcopeniaRisk || 'Sin evaluación')}${record.mna_score != null ? ` · MNA ${record.mna_score}` : ''}${record.vgs_status ? ` · VGS ${record.vgs_status}` : ''}</div>
      </div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">ASIGNACIÓN DE RECURSOS METABÓLICOS</div>
    <div class="grid-3">
      <div class="cell">
        <div class="lbl">PROTEÍNAS</div>
        <div class="val">${p}g (${record.macro_prot_pct || 0}%)</div>
        <div class="sub">${calc.macros?.protGkg || 0} g/kg</div>
      </div>
      <div class="cell">
        <div class="lbl">CARBOHIDRATOS</div>
        <div class="val">${c}g (${record.macro_cho_pct || 0}%)</div>
        <div class="sub">${calc.macros?.choGkg || 0} g/kg</div>
      </div>
      <div class="cell">
        <div class="lbl">LÍPIDOS</div>
        <div class="val">${f}g (${record.macro_fat_pct || 0}%)</div>
        <div class="sub">${calc.macros?.fatGkg || 0} g/kg</div>
      </div>
      <div class="cell"><div class="lbl">GASTO BASAL (TMB)</div><div class="val">${calc.bmr ?? '--'} KCAL</div></div>
      <div class="cell"><div class="lbl">VCT TOTAL (TDEE)</div><div class="val poison">${calc.tdee ?? '--'} KCAL</div></div>
      <div class="cell"><div class="lbl">HIDRATACIÓN</div><div class="val sky">${calc.waterLiters ?? '--'} L/DÍA</div></div>
    </div>
  </div>

  <div class="section-block">
    <div class="tag">ANÁLISIS CLÍNICO Y FISIOPATOLÓGICO IA</div>
    <div class="card">
      ${
        ai
          ? `
            <div class="ai-heading sky-txt">DIAGNÓSTICO TÉCNICO INTEGRAL</div>
            <div>${escapeHtml(ai.nutritional_diagnosis || 'Sin registro.')}</div>
            <div class="ai-heading purple-txt">ANÁLISIS FISIOPATOLÓGICO CRÍTICO</div>
            <div>${escapeHtml(ai.summary || 'Sin registro.')}</div>
            ${recsHtml ? `<div class="ai-heading poison-txt">PLAN DE INTERVENCIÓN TÁCTICO</div><ul class="clean">${recsHtml}</ul>` : ''}
            ${goalsHtml ? `<div class="ai-heading gold-txt">METAS SMART</div><ul class="clean">${goalsHtml}</ul>` : ''}
            ${ai.follow_up ? `<div class="ai-heading sky-txt">SEGUIMIENTO</div><div>${escapeHtml(ai.follow_up)}</div>` : ''}
          `
          : `<div>Análisis IA no iniciado para este expediente.</div>`
      }
    </div>
  </div>

  ${
    record.professional_indications
      ? `<div class="section-block">
          <div class="tag">INDICACIONES PROFESIONALES ADICIONALES</div>
          <div class="card">${escapeHtml(record.professional_indications)}</div>
        </div>`
      : ''
  }

  <div class="signature">
    <div class="sig-name">CAMILA OLIVARES ARCE</div>
    <div class="sig-role">NUTRICIONISTA CLÍNICA · REGISTRO NACIONAL DE SALUD</div>
  </div>
  <div class="footer">
    <span>SISTEMA DE CONTROL BIOMÉTRICO "NÚCLEO METABÓLICO" · CONFIDENCIAL</span>
    <span>SYNDROME OS v9.0</span>
  </div>
</body>
</html>`;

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

export async function generateMealPlanReport(patient: Partial<Patient>, plan: Partial<MealPlan>) {
  const totalKcal = plan.total_kcal ?? plan.kcal_target ?? 0;
  const protG = plan.prot_g ?? plan.protein_target ?? 0;
  const choG = plan.cho_g ?? plan.cho_target ?? 0;
  const fatG = plan.fat_g ?? plan.fat_target ?? 0;

  const portionRows = Object.entries(plan.portions || {})
    .filter(([, count]) => typeof count === 'number' && count > 0)
    .map(([key, count]) => {
      const meta = PORTION_LABELS[key] || {
        name: key.replace(/_/g, ' ').toUpperCase(),
        example: 'Porción de intercambio INTA',
      };
      return `
        <tr>
          <td><strong>${escapeHtml(meta.name)}</strong><br/><span class="sub">${escapeHtml(meta.example)}</span></td>
          <td class="num">${count}</td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0; padding: 20px; background: #050508; color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 11px; line-height: 1.45;
    }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid ${COLORS.pink}; padding-bottom: 12px; margin-bottom: 16px; }
    .title { font-size: 22px; font-weight: 900; margin: 0; }
    .title span { color: ${COLORS.pink}; }
    .sub-id { color: #94a3b8; font-size: 9px; margin-top: 4px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .cell { background: #0d0d14; border: 1px solid #2a2a38; padding: 10px; }
    .lbl { color: #94a3b8; font-size: 8px; font-weight: 700; text-transform: uppercase; }
    .val { font-size: 14px; font-weight: 900; margin-top: 3px; color: #ffffff; }
    table { width: 100%; border-collapse: collapse; background: #0d0d14; border: 1px solid #2a2a38; }
    th { background: ${COLORS.pink}; color: #050508; text-align: left; padding: 8px 10px; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; }
    td { padding: 8px 10px; border-bottom: 1px solid #1e1e2b; color: #f8fafc; }
    td.num { text-align: right; font-weight: 900; font-size: 13px; color: ${COLORS.neon}; width: 90px; }
    .sub { color: #94a3b8; font-size: 9px; }
    .signature { margin-top: 24px; text-align: right; border-top: 1px solid #222230; padding-top: 12px; }
    .sig-name { font-size: 12px; font-weight: 900; }
    .sig-role { font-size: 8.5px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">PLAN <span>ALIMENTARIO</span></h1>
      <div class="sub-id">${escapeHtml(plan.title || 'Protocolo de Porciones de Intercambio INTA')} · ${escapeHtml((patient.full_name || 'Paciente').toUpperCase())}</div>
    </div>
    <div style="text-align:right">
      <div style="color:${COLORS.neon};font-weight:900;font-size:16px">${totalKcal} KCAL</div>
      <div class="sub">${plan.created_at ? new Date(plan.created_at).toLocaleDateString('es-CL') : new Date().toLocaleDateString('es-CL')}</div>
    </div>
  </div>

  <div class="grid-4">
    <div class="cell"><div class="lbl">CALORÍAS TOTALES</div><div class="val" style="color:${COLORS.neon}">${totalKcal} kcal</div></div>
    <div class="cell"><div class="lbl">PROTEÍNAS</div><div class="val" style="color:${COLORS.pink}">${protG} g</div></div>
    <div class="cell"><div class="lbl">CARBOHIDRATOS</div><div class="val" style="color:${COLORS.sky}">${choG} g</div></div>
    <div class="cell"><div class="lbl">LÍPIDOS</div><div class="val" style="color:${COLORS.gold}">${fatG} g</div></div>
  </div>

  <table>
    <thead>
      <tr><th>Grupo de Alimento (Porciones de Intercambio)</th><th style="text-align:right">Porciones / Día</th></tr>
    </thead>
    <tbody>
      ${portionRows || '<tr><td colspan="2">Sin porciones asignadas.</td></tr>'}
    </tbody>
  </table>

  ${plan.notes ? `<div class="cell" style="margin-top:14px"><div class="lbl">OBSERVACIONES</div><div style="margin-top:4px">${escapeHtml(plan.notes)}</div></div>` : ''}

  <div class="signature">
    <div class="sig-name">CAMILA OLIVARES ARCE</div>
    <div class="sig-role">NUTRICIONISTA CLÍNICA · PROTOCOLO NUTRIHORROR MINSAL</div>
  </div>
</body>
</html>`;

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
