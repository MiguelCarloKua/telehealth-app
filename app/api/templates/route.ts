import { readBody, route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { addTemplate, listTemplates } from '@/lib/server/templates';

export const GET = route(async () => listTemplates(await requireSession('doctor')));
export const POST = route(async (request) => addTemplate(await requireSession('doctor'), await readBody(request)));
