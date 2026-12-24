import { readBody, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { changeTemplate, deleteTemplate } from '@/lib/server/templates';

export const PATCH = route<WithId>(async (request, { params }) => changeTemplate(await requireSession('doctor'), (await params).id, await readBody(request)));
export const DELETE = route<WithId>(async (_request, { params }) => deleteTemplate(await requireSession('doctor'), (await params).id));
