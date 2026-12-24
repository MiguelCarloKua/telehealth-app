import { route } from '@/lib/server/http';
import { listRefills } from '@/lib/server/medicines';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => listRefills(await requireSession('doctor')));
