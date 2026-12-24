import { AIConversation } from '@/lib/models/AIConversation';
import { ownConversation, showMessage } from '@/lib/server/conversations';
import { areaOf, listDoctors } from '@/lib/server/doctors';
import { route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route<WithId>(async (_request, { params }) => {
  const session = await requireSession('patient');
  const chat = await ownConversation(session, (await params).id);
  const doctors = chat.messages.some((message) => message.doctor) ? await listDoctors(await areaOf(session)) : [];
  return { id: String(chat._id), for: chat.about ? String(chat.about) : null, title: chat.title, messages: chat.messages.map((message) => showMessage(message, doctors)) };
});
export const DELETE = route<WithId>(async (_request, { params }) => {
  const chat = await ownConversation(await requireSession('patient'), (await params).id);
  await AIConversation.deleteOne({ _id: chat._id });
});
