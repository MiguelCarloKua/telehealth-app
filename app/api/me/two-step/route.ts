import { readBody, route } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';
import { changeTwoStep } from '@/lib/server/twostep';

export const POST = route(async (request) => changeTwoStep(await requireAccount(), await readBody(request)));
