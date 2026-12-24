import { readBody, route, type WithId } from '@/lib/server/http';
import { changeMember, removeMember } from '@/lib/server/members';
import { requireSession } from '@/lib/server/session';

export const PATCH = route<WithId>(async (request, { params }) => changeMember(await requireSession('patient'), (await params).id, await readBody(request)));
export const DELETE = route<WithId>(async (request, { params }) => removeMember(await requireSession('patient'), (await params).id, await readBody(request)));
