import { Notification } from '@/lib/models/Notification';
import { route } from '@/lib/server/http';
import { requireSession } from '@/lib/server/session';

export const PATCH = route(async () => {
  await Notification.updateMany({ user: (await requireSession()).id, isRead: false }, { isRead: true });
});
