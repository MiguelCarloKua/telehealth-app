'use client';
import { useState } from 'react';
import { api, useAction } from '@/lib/client';
import type { DoctorCard } from '@/lib/types';
import { Icon } from './icons';
import { Problem } from './ui';

export function SaveDoctor({ doctor, className = 'link gap-2' }: { doctor: DoctorCard; className?: string }) {
  const [saved, setSaved] = useState(doctor.saved), { busy, error, run } = useAction();
  return <span><button type="button" className={className} aria-pressed={saved} aria-label={saved ? `Remove Dr. ${doctor.last} from saved doctors` : `Save Dr. ${doctor.last}`} disabled={busy} onClick={() => run(async () => { await api(`/doctors/${doctor.id}/save`, saved ? 'DELETE' : 'PUT'); setSaved(!saved); })}><span className={saved ? '[&_path]:fill-gold' : ''}><Icon name="star" size={20} /></span>{saved ? 'Saved' : 'Save'}</button><Problem>{error}</Problem></span>;
}
