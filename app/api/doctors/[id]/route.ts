import { doctorProfile } from '@/lib/server/doctors';
import { route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route<WithId>(async (_request, { params }) => doctorProfile(await requireSession(), (await params).id));
