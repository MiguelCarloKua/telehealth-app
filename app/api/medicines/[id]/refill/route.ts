import { readBody, route, type WithId } from '@/lib/server/http';
import { askRefill } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const POST = route<WithId>(async (request, { params }) => askRefill(await requireSession('patient'), (await params).id, await readBody(request)));
