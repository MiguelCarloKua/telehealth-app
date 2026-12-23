import { areaOf, listDoctors } from '@/lib/server/doctors';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => {
  const area = await areaOf(await requireSession());
  return { area: area?.name ?? null, doctors: await listDoctors(area) };
});
