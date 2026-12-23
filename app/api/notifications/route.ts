import { Notification } from '@/lib/models/Notification';
import { route } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';

export const PATCH = route(async () => {
  await Notification.updateMany({ user: (await requireAccount()).id, isRead: false }, { isRead: true });
});
