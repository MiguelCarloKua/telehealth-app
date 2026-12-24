import { route, type WithId } from '@/lib/server/http';
import { openPatient } from '@/lib/server/patients';
import { requireSession } from '@/lib/server/session';

/** A patient's file. With ?glance=yes only the few facts shown before a visit. */
export const GET = route<WithId>(async (request, { params }) => openPatient(await requireSession('doctor'), (await params).id, request.nextUrl.searchParams.get('glance') === 'yes'));
