# LinKod

LinKod helps patients in the Philippines find a doctor near them, book a visit, meet by video or chat, and keep what the doctor wrote.

> LinKod is a student project. MedAI suggests who to see and can't diagnose. Do not put real health records in it.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer and a [MongoDB](https://www.mongodb.com) database.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

Open http://localhost:3000. To load made-up sample accounts, set `SEED_SECRET` and `DEMO_PASSWORD` in `.env.local`, start the app, and run:

```bash
npm run seed
```

Log in as `ligaya@linkod.example` (patient) or `magbanua@linkod.example` (doctor) with the `DEMO_PASSWORD` you chose. `npm run seed everything` empties the database first.

## What it does

- **MedAI** reads your symptoms and picks a doctor who treats them, with the reasons and the next free time. Emergencies get a number to call, never a booking. Without an AI key it matches words instead.
- **Booking** only offers times that are really free. Two people can't take the same one.
- **Visits** happen by video or chat, and only the patient and doctor can open them.
- **Records** keep notes, prescriptions and follow-ups. Doctors only see patients who booked them.
- **Doctors** set weekly hours and days off, and write the summary during or after the visit.

## How it is built

Next.js, React, TypeScript, Tailwind CSS, and MongoDB with Mongoose.

- `app/api/` holds the routes. Each one checks the login itself.
- `lib/server/` holds sessions, limits, and the rules on who may see what
- `lib/{time,slots,visits,triage}.ts` hold rules that need no database
- `components/screens/` holds one file per screen

## Tests

```bash
npm test
```

The second set runs against a started app with an empty or sample database. It adds and changes data, so never point it at a real one.

```bash
npm run test:api
```

## Before using it for real

- Check each doctor's license. Anyone can sign up as a doctor today.
- Run your own Jitsi server and set `VIDEO_HOST`.
- Put the app behind a proxy that sets `X-Forwarded-For` itself, because the login limits use it.
