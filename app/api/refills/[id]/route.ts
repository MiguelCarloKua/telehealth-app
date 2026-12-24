import { readBody, route, type WithId } from '@/lib/server/http';
import { answerRefill } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const PATCH = route<WithId>(async (request, { params }) => answerRefill(await requireSession('doctor'), (await params).id, await readBody(request)));
