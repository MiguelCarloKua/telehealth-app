import { readBody, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { joinWait, listWaits } from '@/lib/server/waitlist';

export const GET = route(async () => listWaits(await requireSession('patient')));
export const POST = route(async (request) => joinWait(await requireSession('patient'), await readBody(request)));
