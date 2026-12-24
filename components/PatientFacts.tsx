import { dayText } from '@/lib/time';
import type { PatientGlance } from '@/lib/types';
import { bmi } from '@/lib/visits';
import { Fact } from './ui';

export function PatientFacts({ file, light = false }: { file: PatientGlance; light?: boolean }) {
  return <>
    <Fact light={light} name="Allergies">{file.allergies.join(', ') || 'None listed'}</Fact><Fact light={light} name="Taking now">{file.taking.join('; ') || 'Nothing listed'}</Fact>
    <Fact light={light} name="Conditions">{file.conditions.join(', ') || 'None listed'}</Fact><Fact light={light} name="BMI">{bmi(file.height, file.weight) ?? 'Not added'}</Fact>
    <Fact light={light} name="Blood type">{file.bloodType ?? 'Not added'}</Fact><Fact light={light} name="Last seen">{file.lastSeen ? `${dayText(file.lastSeen.on)}, ${file.lastSeen.specialty}` : 'First visit'}</Fact></>;
}
