'use client';
import Link from 'next/link';
import { Icon, Logo } from '@/components/icons';
import { NoteBody, PrescriptionBody } from '@/components/RecordParts';
import { Fact, Loading } from '@/components/ui';
import { kindText } from '@/components/VisitPanel';
import { useApi } from '@/lib/client';
import { peso } from '@/lib/money';
import { longDayText, timeText } from '@/lib/time';
import type { Person, Prescription } from '@/lib/types';
import type { VisitDetail } from './VisitSummary';

const full = (person: Person) => `${person.first} ${person.last}`;
function Sheet({ title, back, warning, children }: { title: string; back: string; warning: string; children: React.ReactNode }) {
  return (
    <div className="wrap max-w-4xl pb-16 pt-5"><div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3"><Link href={back} className="link gap-2"><Icon name="back" size={20} />Back</Link><button type="button" className="btn btn-pri" onClick={() => window.print()}><Icon name="print" />Print or save as PDF</button></div>
      <article className="sheet"><header className="flex flex-wrap items-center justify-between gap-5"><Logo /><p className="max-w-[22em] text-base font-bold">{warning}</p></header><h1 className="title mb-7 mt-8">{title}</h1>{children}</article></div>
  );
}
const People = ({ patient, birthday, doctor, license, children }: { patient: Person; birthday: string | null; doctor: Person & { specialty: string }; license: string; children?: React.ReactNode }) => (
  <dl className="mb-9 grid gap-x-8 gap-y-5 border-t-3 border-ink pt-5 sm:grid-cols-2"><Fact name="Patient">{full(patient)}{birthday && <span className="block font-normal">Born {longDayText(birthday).replace(/^\w+, /, '')}</span>}</Fact><Fact name="Doctor">Dr. {full(doctor)}<span className="block font-normal">{doctor.specialty}{license && `. License ${license}`}</span></Fact>{children}</dl>
);

function OfVisit({ id, receipt }: { id: string; receipt: boolean }) {
  const { data, error, reload } = useApi<VisitDetail>(`/appointments/${id}`);
  if (!data) return <Loading error={error} retry={reload} />;
  const { visit, note, prescriptions, paper } = data, back = `/patient/records/${id}`;
  const when = <Fact name="Visit">{longDayText(visit.date)}<span className="block font-normal">{kindText(visit)}, {timeText(visit.startTime)} to {timeText(visit.endTime)}</span></Fact>;
  if (!receipt) return <Sheet title="Visit summary" back={back} warning="A copy from the patient’s LinKod records."><People patient={visit.patient} doctor={visit.doctor} {...paper}>{when}</People>{note ? <NoteBody note={note} /> : <p>The doctor hasn’t added notes yet.</p>}{note?.followUp && <p className="mt-6"><b>Follow-up:</b> {longDayText(note.followUp)}</p>}{prescriptions.map((prescription) => <section key={prescription.id} className="mt-9"><h2 className="sub">Prescription</h2><PrescriptionBody prescription={prescription} /></section>)}</Sheet>;
  if (visit.status !== 'completed' || visit.fee === null) return <Sheet title="No receipt" back={back} warning=""><p>{visit.fee === null ? `Dr. ${visit.doctor.last} didn’t list a fee when this visit was booked.` : 'There is a receipt once the visit is finished.'}</p></Sheet>;
  return <Sheet title="Visit receipt" back={back} warning="Not an official receipt, and not proof of payment."><People patient={visit.patient} doctor={visit.doctor} {...paper}>{when}<Fact name="Reference"><span className="font-mono">{visit.id.slice(-10).toUpperCase()}</span></Fact></People>
    <table className="w-full text-left"><thead><tr className="border-b-3 border-ink"><th className="pb-2">For</th><th className="pb-2 text-right">Fee</th></tr></thead><tbody><tr className="border-b border-line"><td className="py-4">{kindText(visit)}, 30 minutes</td><td className="py-4 text-right text-xl font-bold">{visit.fee === 0 ? 'Free' : peso(visit.fee)}</td></tr></tbody></table>
    <p className="mt-6">This shows the doctor’s fee at the time of booking. LinKod doesn’t take payments, and doesn’t know if this was paid. For tax or insurance, ask Dr. {visit.doctor.last} for an official receipt.</p></Sheet>;
}
function OfPrescription({ id }: { id: string }) {
  const { data, error, reload } = useApi<{ prescription: Prescription; patient: Person & { birthday: string | null }; license: string }>(`/prescriptions/${id}`);
  if (!data) return <Loading error={error} retry={reload} />;
  const { prescription, patient, license } = data;
  return <Sheet title="Prescription" back="/patient/records" warning="A copy for your records. It isn’t signed, so a pharmacy may not accept it."><People patient={patient} birthday={patient.birthday} doctor={prescription.doctor} license={license} /><PrescriptionBody prescription={prescription} /></Sheet>;
}
export type PrintKind = 'visit' | 'receipt' | 'prescription';
export const Print = ({ kind, id }: { kind: PrintKind; id: string }) => (kind === 'prescription' ? <OfPrescription id={id} /> : <OfVisit id={id} receipt={kind === 'receipt'} />);
