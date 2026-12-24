import { after } from 'next/server';
import connectDB from '@/lib/db';
import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { User } from '@/lib/models/User';
import { readExpiry, readLicense, tellAdmins } from '@/lib/server/approval';
import { readBirthday, readGender } from '@/lib/server/basics';
import { sendConfirm } from '@/lib/server/emails';
import { HttpError, image, readBody, route, text } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';
import { newPassword } from '@/lib/server/password';
import { startSession } from '@/lib/server/session';
import { passwordProblem } from '@/lib/password';

export const POST = route(async (request) => {
  const body = await readBody(request);
  const name = { max: 80 };
  const account = {
    firstname: text(body, 'first', 'Your first name', name), lastname: text(body, 'last', 'Your last name', name),
    email: text(body, 'email', 'Your email', { max: 200 }).toLowerCase(), phoneNumber: text(body, 'phone', 'Your phone number', { max: 20 }).replace(/[\s-]/g, ''),
    profileImage: image(body.image),
  };
  if (!/^\S+@\S+\.\S+$/.test(account.email)) throw new HttpError(400, 'That email doesn’t look right.');
  if (!/^\+?\d{7,15}$/.test(account.phoneNumber)) throw new HttpError(400, 'That phone number doesn’t look right.');
  const problem = passwordProblem(body.password);
  if (problem) throw new HttpError(400, problem);

  await connectDB();
  await limit(`register|${address(request)}`, 20, 60, 'Too many new accounts from here. Try again in an hour.');
  const taken = await User.findOne({ $or: [{ email: account.email }, { phoneNumber: account.phoneNumber }] }).select('email').lean<{ email: string }>();
  if (taken) throw new HttpError(409, taken.email === account.email ? 'That email already has an account. Log in instead.' : 'That phone number already has an account.');
  const password = await newPassword(body.password);

  let user;
  if (body.role === 'doctor') {
    const licenseNumber = readLicense(body);
    if (await Doctor.exists({ licenseNumber })) throw new HttpError(409, 'That license number already has an account.');
    user = await Doctor.create({ ...account, password, role: 'doctor', approval: 'waiting', licenseNumber, licenseExpires: readExpiry(body.expires), specialty: text(body, 'specialty', 'Your specialty', name), experience: 0 });
    await tellAdmins(`Dr. ${account.firstname} ${account.lastname}`);
  } else if (body.role === 'patient') {
    user = await Patient.create({ ...account, password, role: 'patient', dateOfBirth: readBirthday(body.birthday), gender: readGender(body.gender) });
  } else throw new HttpError(400, 'Choose patient or doctor.');

  const id = String(user._id);
  after(() => sendConfirm(id, account.email));
  await startSession(id);
  return { role: user.role };
});
