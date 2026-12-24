import { readBody, route, type WithId } from '@/lib/server/http';
import { markDose } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const POST = route<WithId>(async (request, { params }) => markDose(await requireSession('patient'), (await params).id, await readBody(request)));
