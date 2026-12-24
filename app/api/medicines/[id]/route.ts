import { readBody, route, type WithId } from '@/lib/server/http';
import { changeMedicine } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const PATCH = route<WithId>(async (request, { params }) => changeMedicine(await requireSession('patient'), (await params).id, await readBody(request)));
