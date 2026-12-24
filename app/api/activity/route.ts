import { doctorsOf } from '@/lib/server/documents';
import { subject } from '@/lib/server/family';
import { route } from '@/lib/server/http';
import { listOpened } from '@/lib/server/opened';
import { requireSession } from '@/lib/server/session';

/** Who opened a patient's file, and who still can. */
export const GET = route(async (request) => {
  const patient = await subject(await requireSession('patient'), request.nextUrl.searchParams.get('for'));
  const [opened, doctors] = await Promise.all([listOpened(patient), doctorsOf(patient)]);
  return { opened, doctors };
});
