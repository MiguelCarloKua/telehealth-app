import { AIConversation } from '@/lib/models/AIConversation';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const GET = route(async () => {
  const { id } = await requireSession('patient');
  const rows = await AIConversation.find({ patient: id, 'messages.0': { $exists: true } }).select('title lastMessageAt').sort({ lastMessageAt: -1 }).limit(20)
    .lean<{ _id: unknown; title: string; lastMessageAt: Date }[]>();
  return rows.map((row) => ({ id: String(row._id), title: row.title, updated: row.lastMessageAt.toISOString() }));
});
