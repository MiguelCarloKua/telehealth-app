import { Session } from '@/lib/models/Session';
import { HttpError, objectId, route, type WithId } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';

export const DELETE = route<WithId>(async (_request, { params }) => {
  const session = await requireAccount();
  const gone = await Session.deleteOne({ _id: objectId((await params).id, 'device'), user: session.id });
  if (!gone.deletedCount) throw new HttpError(404, 'That device is already logged out.');
});
