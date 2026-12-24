import { AIConversation } from '@/lib/models/AIConversation';
import { Patient } from '@/lib/models/Patient';
import { findArea } from '@/lib/areas';
import { ownConversation, showMessage, type Conversation, type StoredMessage } from '@/lib/server/conversations';
import { listDoctors } from '@/lib/server/doctors';
import { subject } from '@/lib/server/family';
import { HttpError, readBody, route, text } from '@/lib/server/http';
import { limit } from '@/lib/server/limit';
import { askGroq } from '@/lib/server/medai';
import { requireSession } from '@/lib/server/session';
import type { UserRow } from '@/lib/server/shape';
import { alarm, mentioned, rankByWords } from '@/lib/triage';
import type { DoctorCard } from '@/lib/types';
import { bmi } from '@/lib/visits';
import mongoose from 'mongoose';

const URGENT = 'What you describe needs help right away. Don’t wait for a booking.';
const CRISIS = 'You don’t have to go through this alone. Please talk to someone now.';

/** Takes one new message. The history comes from the database, so a browser can't rewrite what was said. */
export const POST = route(async (request) => {
  const session = await requireSession('patient');
  const body = await readBody(request);
  const message = text(body, 'message', 'Your message', { max: 1000 });
  const chat: Conversation | null = body.conversationId ? await ownConversation(session, body.conversationId) : null;
  // Everything in one chat is about the same person. A family member who was removed since falls back to the patient.
  const about = await subject(session, chat ? chat.about && String(chat.about) : body.for).catch((error) => { if (chat) return session.id; throw error; });
  if (chat && chat.messages.length > 100) throw new HttpError(409, 'This chat is full. Start a new one.');
  // An emergency is always answered. Only calls to the paid AI service are counted.
  const history = chat?.messages ?? [];
  // "Those aren't my symptoms" skips the word check for this one message. The AI can still raise the alarm.
  const danger = body.notUrgent === true ? null : alarm(message);

  let answer: StoredMessage;
  let doctors: DoctorCard[] = [];
  if (danger) answer = { role: 'assistant', kind: danger, content: danger === 'crisis' ? CRISIS : URGENT };
  else {
    await limit(`medai|${session.id}`, 30, 60, 'You’ve asked MedAI a lot this hour. Look through the doctors yourself, or try again later.');
    const [me, home] = await Promise.all([Patient.findById(about).select('height weight bloodType allergies medicalHistory').lean<UserRow>(), Patient.findById(session.id).select('area').lean<UserRow>()]);
    doctors = await listDoctors(findArea(home?.area));
    const open = doctors.filter((doctor) => doctor.next);
    const said = [...history.filter(({ role }) => role === 'user').slice(-3).map(({ content }) => content), message].join('. ');
    const advice = await askGroq(
      [...history.slice(-10).map(({ role, content }) => ({ role, content })), { role: 'user', content: message }], open,
      { bloodType: me?.bloodType ?? null, allergies: me?.allergies ?? [], conditions: me?.medicalHistory ?? [], bmi: bmi(me?.height, me?.weight) },
    );
    if (advice?.urgent) answer = { role: 'assistant', kind: alarm(said) === 'crisis' ? 'crisis' : 'urgent', content: advice.reply };
    else if (advice) {
      const doctor = open[advice.doctors[0] - 1];
      const matched = doctor ? [...new Set([...mentioned(said, doctor.treats), ...doctor.treats.filter((tag) => advice.about.includes(tag))])] : [];
      answer = { role: 'assistant', content: advice.reply, kind: doctor ? 'match' : 'text', doctor: doctor ? new mongoose.Types.ObjectId(doctor.id) : null, matched };
    } else {
      const [best] = rankByWords(message, open);
      answer = {
        role: 'assistant', offline: true, kind: best ? 'match' : 'text', doctor: best ? new mongoose.Types.ObjectId(best.doctor.id) : null, matched: best?.matched ?? [],
        content: best ? 'MedAI isn’t answering right now, so we matched your words with what doctors list. This one fits best.'
          : 'MedAI isn’t answering right now, and no doctor lists the words you used. Try a simpler word like “fever”, or look through the doctors yourself.',
      };
    }
  }
  const added = [{ role: 'user', content: message }, answer];
  const saved = chat
    ? await AIConversation.findOneAndUpdate({ _id: chat._id, patient: session.id }, { $push: { messages: { $each: added } }, lastMessageAt: new Date() }, { returnDocument: 'after' }).select('_id')
    : await AIConversation.create({ patient: session.id, about: about === session.id ? null : about, title: message.length > 50 ? `${message.slice(0, 50)}…` : message, messages: added });
  return { id: String(saved._id), message: showMessage(answer, doctors) };
});
