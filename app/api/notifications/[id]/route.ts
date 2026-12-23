import { Notification } from '@/lib/models/Notification';
import { objectId, route, type WithId } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const PATCH = route<WithId>(async (_request, { params }) => {
  const session = await requireSession();
  await Notification.updateOne({ _id: objectId((await params).id, 'notification'), user: session.id }, { isRead: true });
});
