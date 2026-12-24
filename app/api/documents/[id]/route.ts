import { changeFile, deleteFile, openFile } from '@/lib/server/documents';
import { readBody, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

/** The file itself. */
export const GET = route<WithId>(async (_request, { params }) => openFile(await requireSession(), (await params).id));
export const PATCH = route<WithId>(async (request, { params }) => changeFile(await requireSession('patient'), (await params).id, await readBody(request)));
export const DELETE = route<WithId>(async (_request, { params }) => deleteFile(await requireSession('patient'), (await params).id));
