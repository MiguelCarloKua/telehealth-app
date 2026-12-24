import { readBody, route } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';
import { saveSettings } from '@/lib/server/settings';

export const PATCH = route(async (request) => saveSettings(await requireAccount(), await readBody(request)));
