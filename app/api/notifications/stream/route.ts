import { Notification } from '@/lib/models/Notification';
import { route } from '@/lib/server/http';
import { requireAccount } from '@/lib/server/session';
import type { Notice } from '@/lib/types';

export const dynamic = 'force-dynamic';
const EVERY = 5_000;
// The browser reconnects by itself, and reconnecting checks the login again.
const LIFETIME = 120_000;

export const GET = route(async (request) => {
  const { id } = await requireAccount();
  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream({
    async start(controller) {
      let last = '';
      const push = async () => {
        const rows = await Notification.find({ user: id, isRead: false }).sort({ createdAt: -1 }).limit(30)
          .lean<{ _id: unknown; title: string; message: string; createdAt: Date; link?: string }[]>().catch(() => null);
        if (!rows) return;
        const data = JSON.stringify(rows.map((row): Notice => ({ id: String(row._id), title: row.title, message: row.message, sent: row.createdAt.toISOString(), link: row.link || null })));
        try { controller.enqueue(encoder.encode(data === last ? ': still here\n\n' : `data: ${data}\n\n`)); last = data; } catch { stop(); }
      };
      const timer = setInterval(push, EVERY);
      const end = setTimeout(() => stop(), LIFETIME);
      stop = () => { clearInterval(timer); clearTimeout(end); try { controller.close(); } catch { /* already closed */ } };
      request.signal.addEventListener('abort', () => stop());
      await push();
    },
    cancel() { stop(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
});
