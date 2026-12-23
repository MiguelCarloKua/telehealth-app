import { bookVisit, listVisits } from '@/lib/server/visits';
import { readBody, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => listVisits(await requireSession()));
export const POST = route(async (request) => bookVisit(await requireSession('patient'), await readBody(request)));
