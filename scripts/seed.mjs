// Loads the sample accounts into a running app: npm run seed. Add "everything" to empty the database first.
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const response = await fetch(`${base}/api/seed${process.argv.includes('everything') ? '?everything=yes' : ''}`, { method: 'POST', headers: { 'x-seed-secret': process.env.SEED_SECRET ?? '' } });
console.log(response.status, await response.text());
if (!response.ok) process.exit(1);
