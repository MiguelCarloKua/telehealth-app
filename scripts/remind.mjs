// Sends the reminders that are due, by calling a running app: npm run remind. A real scheduler can call the same address. See README.md.
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const response = await fetch(`${base}/api/reminders`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? ''}` } });
console.log(response.status, response.status === 404 ? 'Set the same CRON_SECRET here and in the app. It needs at least 16 characters.' : await response.text());
if (!response.ok) process.exit(1);
