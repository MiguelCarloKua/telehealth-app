import { Notification } from '@/lib/models/Notification';
import { objectId, route, type WithId } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';

export const PATCH = route<WithId>(async (_request, { params }) => {
  const session = await requireAccount();
  await Notification.updateOne({ _id: objectId((await params).id, 'notification'), user: session.id }, { isRead: true });
});
