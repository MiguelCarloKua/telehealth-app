import { subject } from '@/lib/server/family';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { patientRecords } from '@/lib/server/visits';

export const GET = route(async (request) => patientRecords(await subject(await requireSession('patient'), request.nextUrl.searchParams.get('for'))));
