import { dayText } from '@/lib/time';
import type { Note, Prescription } from '@/lib/types';

export const NoteBody = ({ note }: { note: Note }) => <dl className="ruled">{[['Why you came', note.complaint], ['Findings', note.findings], ['Diagnosis', note.diagnosis], ['What to do next', note.advice]].map(([name, text]) => <div key={name} className="border-b border-line py-4"><dt className="text-base font-semibold text-mute">{name}</dt><dd className="mt-0.5 whitespace-pre-line text-[1.1875rem]">{text}</dd></div>)}</dl>;
export const PrescriptionBody = ({ prescription, by = false }: { prescription: Prescription; by?: boolean }) => (
  <div className="ruled flex flex-wrap justify-between gap-x-8 gap-y-3 pt-4"><ul className="grid gap-4">{prescription.medicines.map((medicine) => <li key={medicine.id}><p className="text-[1.3125rem] font-bold">{medicine.name}, {medicine.dosage}</p><p>{medicine.frequency}, {medicine.duration}</p>{medicine.ended && <p className="text-mute">Stopped {dayText(medicine.ended)}</p>}{medicine.instructions && <p className="text-mute">{medicine.instructions}</p>}</li>)}</ul>
    <p className="text-mute">Issued {dayText(prescription.issued)}{by && <><br />Dr. {prescription.doctor.first} {prescription.doctor.last}</>}</p></div>
);
