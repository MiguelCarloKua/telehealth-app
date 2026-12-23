import { decide } from '@/lib/server/approval';
import { readBody, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const PATCH = route<WithId>(async (request, { params }) => decide(await requireSession('admin'), (await params).id, await readBody(request)));
