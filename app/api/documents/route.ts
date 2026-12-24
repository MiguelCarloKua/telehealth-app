import { addFile, doctorsOf, listFiles } from '@/lib/server/documents';
import { subject } from '@/lib/server/family';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async (request) => {
  const patient = await subject(await requireSession('patient'), request.nextUrl.searchParams.get('for'));
  const [documents, doctors] = await Promise.all([listFiles(patient), doctorsOf(patient)]);
  return { documents, doctors };
});
export const POST = route(async (request) => addFile(await requireSession('patient'), request));
