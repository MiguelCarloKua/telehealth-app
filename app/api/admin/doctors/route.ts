import { listApplicants } from '@/lib/server/approval';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => { await requireSession('admin'); return listApplicants(); });
