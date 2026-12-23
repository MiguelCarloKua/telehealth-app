import { dayText } from '@/lib/time';
import type { PatientFile } from '@/lib/types';
import { bmi, courseProgress } from '@/lib/visits';
import { Fact } from './ui';

export function takingNow(file: PatientFile, today: string) {
  return file.prescriptions.filter(({ status }) => status === 'active').flatMap((prescription) => prescription.medicines.filter((medicine) => !courseProgress(medicine.duration, prescription.issued, today)?.over)).map(({ name, dosage }) => `${name}, ${dosage}`);
}
export function PatientFacts({ file, today, light = false }: { file: PatientFile; today: string; light?: boolean }) {
  const last = file.notes[0], medicines = takingNow(file, today);
  return <>
    <Fact light={light} name="Allergies">{file.allergies.join(', ') || 'None listed'}</Fact><Fact light={light} name="Taking now">{medicines.join('; ') || 'Nothing listed'}</Fact>
    <Fact light={light} name="Conditions">{file.conditions.join(', ') || 'None listed'}</Fact><Fact light={light} name="BMI">{bmi(file.height, file.weight) ?? 'Not added'}</Fact>
    <Fact light={light} name="Blood type">{file.bloodType ?? 'Not added'}</Fact><Fact light={light} name="Last seen">{last ? `${dayText(last.written)}, ${last.doctor.specialty}` : 'First visit'}</Fact></>;
}
