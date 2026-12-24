import { route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';
import { leaveWait } from '@/lib/server/waitlist';

export const DELETE = route<WithId>(async (_request, { params }) => leaveWait(await requireSession('patient'), (await params).id));
