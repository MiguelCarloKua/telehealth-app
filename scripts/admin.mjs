// Makes an admin, or gives an existing one a new password. It needs the database address, so only someone who runs the app can use it.
//   npm run admin -- you@example.com First Last
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const stop = (message) => { console.error(message); process.exit(1); };
const [address, firstname, ...rest] = process.argv.slice(2);
const email = address?.trim().toLowerCase(), lastname = rest.join(' ');
if (!/^\S+@\S+\.\S+$/.test(email ?? '')) stop('Use it like this: npm run admin -- you@example.com First Last');
if (!process.env.MONGODB_URI) stop('MONGODB_URI is not set.');

await mongoose.connect(process.env.MONGODB_URI);
const users = mongoose.connection.collection('users');
const found = await users.findOne({ email });
if (found && found.role !== 'admin') stop('That email already belongs to a patient or doctor. Use another one.');
if (!found && (!firstname || !lastname)) stop('Add a first and last name: npm run admin -- you@example.com First Last');

const plain = `${randomBytes(12).toString('base64url')}7a`;
const password = await bcrypt.hash(plain, 10), now = new Date();
// A new password logs out every device, and turns off two-step login in case the phone is gone.
if (found) await mongoose.connection.collection('sessions').deleteMany({ user: found._id });
if (found) await users.updateOne({ _id: found._id }, { $set: { password, updatedAt: now }, $unset: { twoStep: 1, recoveryCodes: 1, sessionToken: 1 } });
else {
  const _id = new mongoose.Types.ObjectId();
  await users.insertOne({ _id, firstname, lastname, email, phoneNumber: `admin-${_id}`, role: 'admin', password, profileImage: null, face: null, closedAt: null, createdAt: now, updatedAt: now });
}
console.log(`${found ? 'New password for' : 'Admin made:'} ${email}\nPassword: ${plain}\nIt is shown only this once. Log in and change it under Settings.`);
await mongoose.disconnect();
