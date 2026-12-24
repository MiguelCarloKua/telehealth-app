import type { Types } from 'mongoose';
import { AIConversation } from '@/lib/models/AIConversation';
import type { AiMessage, DoctorCard } from '@/lib/types';
import { HttpError, objectId } from './http';
import type { Session } from './session';

export interface StoredMessage { role: 'user' | 'assistant'; content: string; kind?: AiMessage['kind']; doctor?: Types.ObjectId | null; matched?: string[]; offline?: boolean }
export interface Conversation { _id: Types.ObjectId; about?: Types.ObjectId | null; title: string; messages: StoredMessage[] }

export async function ownConversation(session: Session, id: unknown) {
  const row = await AIConversation.findOne({ _id: objectId(id, 'chat'), patient: session.id }).lean<Conversation>();
  if (!row) throw new HttpError(404, 'We couldn’t find that chat.');
  return row;
}
/** Doctor cards are rebuilt each time, so an old chat never offers a time that has gone. */
export const showMessage = (message: StoredMessage, doctors: DoctorCard[]): AiMessage => ({
  role: message.role, content: message.content, kind: message.kind ?? 'text', matched: message.matched ?? [], offline: message.offline ?? false,
  doctor: message.doctor ? doctors.find((doctor) => doctor.id === String(message.doctor)) ?? null : null,
});
