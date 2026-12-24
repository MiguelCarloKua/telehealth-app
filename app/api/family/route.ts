import { addMember, listFamily } from '@/lib/server/members';
import { readBody, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => listFamily(await requireSession('patient')));
export const POST = route(async (request) => addMember(await requireSession('patient'), await readBody(request)));
