import type { Patient, ClinicalRecord } from '../types';

export interface ClinicalReminder {
  id: string;
  patientId: string;
  patientName: string;
  kind: 'kdigo' | 'pscv' | 'overdue' | 'no_record';
  severity: 'danger' | 'warning';
  title: string;
  detail: string;
  daysSince?: number;
}

const MS_PER_DAY = 86400000;

export function evaluateClinicalReminders(
  patients: Patient[],
  records: ClinicalRecord[],
  now: Date = new Date()
): ClinicalReminder[] {
  const latestByPatient = new Map<string, ClinicalRecord>();
  const sorted = [...(records || [])].sort((a, b) => {
    const ta = a.record_date ? new Date(a.record_date).getTime() : 0;
    const tb = b.record_date ? new Date(b.record_date).getTime() : 0;
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });

  for (const r of sorted) {
    if (r.patient_id && !latestByPatient.has(r.patient_id)) {
      latestByPatient.set(r.patient_id, r);
    }
  }

  const reminders: ClinicalReminder[] = [];
  const nowMs = now.getTime();

  for (const p of patients || []) {
    if (!p.id) continue;
    const patientName = p.full_name?.trim() || 'Paciente';
    const latest = latestByPatient.get(p.id);

    if (!latest) {
      reminders.push({
        id: `norec-${p.id}`,
        patientId: p.id,
        patientName,
        kind: 'no_record',
        severity: 'warning',
        title: 'SIN EVALUACIÓN INICIAL',
        detail: 'Aún no registra ficha antropométrica o control clínico.',
      });
      continue;
    }

    const stage = latest.kdigo_stage || '';
    const isKdigoAlert =
      stage.startsWith('G3') ||
      stage.startsWith('G4') ||
      stage.startsWith('G5') ||
      (typeof latest.gfr === 'number' && Number.isFinite(latest.gfr) && latest.gfr < 60);

    if (isKdigoAlert) {
      reminders.push({
        id: `kdigo-${p.id}`,
        patientId: p.id,
        patientName,
        kind: 'kdigo',
        severity: 'danger',
        title: `ALERTA RENAL ${stage || 'KDIGO'}`,
        detail:
          latest.gfr != null
            ? `TFG ${latest.gfr} mL/min/1.73m² · Seguimiento nefro-nutricional prioritario.`
            : 'Estadio KDIGO avanzado activo.',
      });
    }

    const highBp = (latest.systolic_bp ?? 0) >= 140 || (latest.diastolic_bp ?? 0) >= 90;
    const highCv = latest.cv_risk === 'Riesgo alto';
    if (highBp || highCv) {
      const parts: string[] = [];
      if (highBp) parts.push(`PA ${latest.systolic_bp ?? '--'}/${latest.diastolic_bp ?? '--'} mmHg`);
      if (highCv) parts.push('Cintura PSCV Riesgo Alto');
      reminders.push({
        id: `pscv-${p.id}`,
        patientId: p.id,
        patientName,
        kind: 'pscv',
        severity: 'danger',
        title: 'ALERTA PSCV / CARDIOMETABÓLICA',
        detail: parts.join(' · '),
      });
    }

    if (latest.record_date) {
      const recMs = new Date(latest.record_date).getTime();
      if (Number.isFinite(recMs)) {
        const daysSince = Math.floor((nowMs - recMs) / MS_PER_DAY);
        if (daysSince > 30) {
          reminders.push({
            id: `overdue-${p.id}`,
            patientId: p.id,
            patientName,
            kind: 'overdue',
            severity: 'warning',
            title: `CONTROL PENDIENTE (${daysSince}d)`,
            detail: `Han pasado ${daysSince} días desde la última evaluación clínica.`,
            daysSince,
          });
        }
      }
    }
  }

  reminders.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'danger' ? -1 : 1;
    }
    if (a.kind === 'overdue' && b.kind === 'overdue') {
      return (b.daysSince ?? 0) - (a.daysSince ?? 0);
    }
    const order = { kdigo: 0, pscv: 1, overdue: 2, no_record: 3 };
    return order[a.kind] - order[b.kind];
  });

  return reminders;
}
