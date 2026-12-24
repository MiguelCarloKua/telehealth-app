import { subject } from '@/lib/server/family';
import { route } from '@/lib/server/http';
import { listMedicines } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const GET = route(async (request) => listMedicines(await subject(await requireSession('patient'), request.nextUrl.searchParams.get('for'))));
