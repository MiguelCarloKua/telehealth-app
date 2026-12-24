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

Log in as `ligaya@linkod.example` (patient) or `magbanua@linkod.example` (doctor) with the `DEMO_PASSWORD` you chose. `malaya@linkod.example` is a doctor still waiting for approval. `npm run seed everything` empties the database first, admins included.

### Make an admin

Patients can only find and book doctors an admin has approved. Admins can't sign up on the website, so make one from here:

```bash
npm run admin -- you@example.com First Last
```

It prints a password once. Log in with it, then change it under Settings. Running it again for the same email gives a new password. It uses the database in `.env.local`, so for a live site put that site's `MONGODB_URI` there first.

## What it does

- **MedAI** reads your symptoms and picks a doctor who treats them, with the reasons and the next free time. Emergencies get a number to call, never a booking. Without an AI key it matches words instead.
- **Finding a doctor** by area, day, video or chat, language and fee. Each doctor has a page with their ratings and what patients wrote. Patients can save doctors.
- **Booking** only offers times that are really free. Two people can't take the same one. On a full day, patients can ask to be told when a time opens.
- **Visits** happen by video or chat, and only the patient and doctor can open them. Both can send photos and PDFs in the chat, save the visit to a calendar, and patients can book the same visit again.
- **Family**: a patient can look after a child or a parent, with separate health basics, records and visits.
- **Records** keep notes, prescriptions and follow-ups. They can be searched and printed. Doctors only see patients who booked them.
- **Medicines** show what to take today, mark doses, and send refill requests to the doctor.
- **Documents** are private until the patient shares them with a doctor, and sharing can be taken back.
- **Who opened my file** shows each patient which doctor opened their file or a document, and when.
- **Reminders** come before visits and at medicine times, in the app and by email if chosen.
- **Doctors** set hours, breaks, fees and time off, write the summary during or after the visit from their own templates, keep private notes, answer refills, and refer patients to another doctor.
- **Admins** check each new doctor's license, then approve or decline it with a reason. They see which licenses run out soon. A doctor with an expired license can't be booked. Admins never see patient records.

### Settings

| Section | Patient | Doctor | Admin |
| --- | --- | --- | --- |
| Name, picture, phone, email | yes | yes | email only |
| Health basics | yes | | |
| Practice: profile, languages, fee, kinds of visit, breaks | | yes | |
| Notifications, in the app and by email | yes | yes | yes |
| Reminder times | visits and medicines | visits | |
| Privacy, download my data, delete account | yes | yes | |
| Password, two-step login, logged-in devices | yes | yes | yes |
| Colors, text size, motion | yes | yes | yes |

## Reminders

Something has to call `/api/reminders` every 5 to 15 minutes with the secret in `CRON_SECRET`:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-site.example/api/reminders
```

Use a cron job, or a scheduler from your host. `npm run remind` does the same for an app on your computer. Calling it too often is safe, because no reminder is sent twice. If nothing calls it, there are no reminders.

## What is real and what is not

- **No payments.** LinKod shows the doctor's fee and a visit receipt. The receipt is not an official one and doesn't prove a payment.
- **Allergy warnings only compare words.** "Penicillin V" matches a listed "Penicillin". "Amoxicillin" doesn't, even though it is related.
- **Printed prescriptions are copies.** They aren't signed, so a pharmacy may not accept them.
- **License dates** are typed in by the doctor and checked by an admin. LinKod doesn't ask the PRC.
- **English only.**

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

The second set runs against a started app with an empty or sample database. It adds and changes data, so never point it at a real one. Start the app with `APP_URL`, `APP_SECRET`, `CRON_SECRET` and `MAIL_OUTBOX` (a full path to a file) set, and give the tests the same values.

```bash
npm run test:api
```

## Before using it for real

- Moving from an older version: everyone has to log in once more. Everything else keeps working, and new settings start with sensible choices. Existing doctors have no fee, languages or license date until someone adds them.
- Moving from a version without approvals: every existing doctor starts as waiting and is hidden from patients until an admin approves them.
- Look up every license on the [PRC website](https://www.prc.gov.ph) before approving. LinKod can't do this by itself.
- Set `APP_SECRET`, `CRON_SECRET`, `APP_URL` and the `MAIL_` settings. Without email, patients and doctors have no way to get back in if they forget their password. Keep `APP_SECRET`: if it changes, two-step login stops working for everyone who uses it.
- Uploaded files are checked for type and size, not for viruses.
- Run your own Jitsi server and set `VIDEO_HOST`.
- Put the app behind a proxy that sets `X-Forwarded-For` itself, because the login limits use it.
