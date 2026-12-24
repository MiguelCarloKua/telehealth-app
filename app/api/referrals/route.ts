import { readBody, route } from '@/lib/server/http';
import { listReferrals, sendReferral } from '@/lib/server/referrals';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => listReferrals(await requireSession()));
export const POST = route(async (request) => sendReferral(await requireSession('doctor'), await readBody(request)));
