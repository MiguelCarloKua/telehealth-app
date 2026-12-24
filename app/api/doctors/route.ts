import { areaOf, listDoctors, savedOf } from '@/lib/server/doctors';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => {
  const session = await requireSession(), area = await areaOf(session);
  return { area: area?.name ?? null, doctors: await listDoctors(area, new Date(), { saved: await savedOf(session) }) };
});
