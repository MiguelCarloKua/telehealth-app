import { route } from '@/lib/server/http';
import { endOtherSessions, listDevices, requireAccount } from '@/lib/server/session';

export const GET = route(async () => listDevices(await requireAccount()));
/** Logs out every device but this one. */
export const DELETE = route(async () => { await endOtherSessions(await requireAccount()); });
