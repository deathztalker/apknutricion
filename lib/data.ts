import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { Patient } from '../types';
import { usePatientStore } from '../store/patientStore';

export function csvEscape(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

async function deliverFile(content: string, fileName: string, mimeType: string, dialogTitle: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } else {
    const filePath = `${FileSystem.documentDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(filePath, content, { encoding: 'utf8' });
    await Sharing.shareAsync(filePath, { mimeType, dialogTitle });
  }
}

export const dataPortability = {
  exportPatientsCSV: async (patients: Patient[]) => {
    if (!patients || patients.length === 0) {
      throw new Error('No hay sujetos registrados para exportar.');
    }

    const header = 'id,full_name,age,birth_date,sex,insurance,rut,phone,address,commune,notes\n';
    const rows = patients
      .map((p) =>
        [
          csvEscape(p.id),
          csvEscape(p.full_name),
          p.age ?? 0,
          csvEscape(p.birth_date),
          csvEscape(p.sex),
          csvEscape(p.insurance),
          csvEscape(p.rut),
          csvEscape(p.phone),
          csvEscape(p.address),
          csvEscape(p.commune),
          csvEscape(p.notes),
        ].join(',')
      )
      .join('\n');

    const csvContent = header + rows;
    const fileName = `Pacientes_Export_${Date.now()}.csv`;
    await deliverFile(csvContent, fileName, 'text/csv', 'Exportar Pacientes');
  },

  exportRecordsCSV: async (records: any[]) => {
    if (!records || records.length === 0) {
      throw new Error('No hay registros clínicos para exportar.');
    }

    const header =
      'id,record_date,patient_name,weight_kg,height_cm,bmi,bmi_status,fat_percent,tdee_kcal,systolic_bp,diastolic_bp,creatinine,pathologies\n';
    const rows = records
      .map((r) =>
        [
          csvEscape(r.id),
          csvEscape(r.record_date),
          csvEscape(r.patients?.full_name || 'Anónimo'),
          r.weight_kg ?? '',
          r.height_cm ?? '',
          r.bmi ?? '',
          csvEscape(r.bmi_status),
          r.fat_percent ?? '',
          r.tdee_kcal ?? '',
          r.systolic_bp ?? '',
          r.diastolic_bp ?? '',
          r.creatinine ?? '',
          csvEscape(Array.isArray(r.pathologies) ? r.pathologies.join('; ') : ''),
        ].join(',')
      )
      .join('\n');

    const csvContent = header + rows;
    const fileName = `Registros_Clinicos_${Date.now()}.csv`;
    await deliverFile(csvContent, fileName, 'text/csv', 'Exportar Registros Clínicos');
  },

  importPatientsCSV: async (): Promise<Partial<Patient>[] | null> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/csv', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return null;

      const asset = result.assets[0];
      let content = '';
      if (Platform.OS === 'web') {
        if (asset.file) {
          content = await asset.file.text();
        }
      } else {
        content = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
      }

      if (!content) return null;

      const normalized = content.replace(/^\uFEFF/, '');
      const lines = normalized.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) return [];

      const firstCols = parseCSVLine(lines[0]).map((c) => c.toLowerCase());
      const hasHeader = firstCols.includes('full_name') || firstCols.includes('nombre') || firstCols[0] === 'id';
      const startIndex = hasHeader ? 1 : 0;

      const patients: Partial<Patient>[] = [];
      for (let i = startIndex; i < lines.length; i++) {
        const parts = parseCSVLine(lines[i]);
        if (parts.length < 2) continue;

        const fullName = parts[1] || '';
        if (!fullName) continue;

        const rawSex = (parts[4] || '').toUpperCase();
        const sex: 'M' | 'F' | '' = rawSex === 'M' || rawSex === 'F' ? rawSex : '';

        patients.push({
          full_name: fullName,
          age: parseInt(parts[2], 10) || 0,
          birth_date: parts[3] || undefined,
          sex,
          insurance: parts[5] || 'FONASA',
          rut: parts[6] || undefined,
          phone: parts[7] || undefined,
          address: parts[8] || undefined,
          commune: parts[9] || undefined,
          notes: parts[10] || undefined,
        });
      }

      return patients;
    } catch (error) {
      console.error('Import Error:', error);
      throw error;
    }
  },

  exportFullBackupJSON: async () => {
    const state = usePatientStore.getState();
    const payload = {
      version: 2,
      app: 'NutriHorror',
      exportedAt: new Date().toISOString(),
      data: {
        patients: state.patients || [],
        guestRecords: state.guestRecords || [],
        mealPlans: state.mealPlans || [],
        biochemicalRecords: state.biochemicalRecords || [],
        lifestyleRecords: state.lifestyleRecords || [],
      },
    };
    const json = JSON.stringify(payload, null, 2);
    const fileName = `NutriHorror_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    await deliverFile(json, fileName, 'application/json', 'Exportar Respaldo Completo');
    return {
      patients: payload.data.patients.length,
      records: payload.data.guestRecords.length,
      mealPlans: payload.data.mealPlans.length,
      labs: payload.data.biochemicalRecords.length,
      lifestyle: payload.data.lifestyleRecords.length,
    };
  },

  importFullBackupJSON: async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return null;

    const asset = result.assets[0];
    let content = '';
    if (Platform.OS === 'web') {
      if (asset.file) content = await asset.file.text();
    } else {
      content = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
    }
    if (!content) throw new Error('Archivo de respaldo vacío.');

    const parsed = JSON.parse(content.replace(/^\uFEFF/, ''));
    const data = parsed?.data ?? parsed;
    if (
      !data ||
      (!Array.isArray(data.patients) &&
        !Array.isArray(data.guestRecords) &&
        !Array.isArray(data.mealPlans) &&
        !Array.isArray(data.biochemicalRecords) &&
        !Array.isArray(data.lifestyleRecords))
    ) {
      throw new Error('Formato de respaldo JSON inválido.');
    }

    return usePatientStore.getState().restoreBackup(
      {
        patients: Array.isArray(data.patients) ? data.patients : [],
        guestRecords: Array.isArray(data.guestRecords) ? data.guestRecords : [],
        mealPlans: Array.isArray(data.mealPlans) ? data.mealPlans : [],
        biochemicalRecords: Array.isArray(data.biochemicalRecords) ? data.biochemicalRecords : [],
        lifestyleRecords: Array.isArray(data.lifestyleRecords) ? data.lifestyleRecords : [],
      },
      'merge'
    );
  },
};
