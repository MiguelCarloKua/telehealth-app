import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { patientRecords } from '@/lib/server/visits';

export const GET = route(async () => patientRecords((await requireSession('patient')).id));
