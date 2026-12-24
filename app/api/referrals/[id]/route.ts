import { route, type WithId } from '@/lib/server/http';
import { dismissReferral } from '@/lib/server/referrals';
import { requireSession } from '@/lib/server/session';

/** "Not now". The patient stops seeing the suggestion. */
export const DELETE = route<WithId>(async (_request, { params }) => dismissReferral(await requireSession('patient'), (await params).id));
