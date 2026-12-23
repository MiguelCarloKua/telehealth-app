import bcrypt from 'bcryptjs';
import connectDB from '@/lib/db';
import { Doctor } from '@/lib/models/Doctor';
import { Patient } from '@/lib/models/Patient';
import { User } from '@/lib/models/User';
import { readLicense, tellAdmins } from '@/lib/server/approval';
import { HttpError, image, readBody, route, text } from '@/lib/server/http';
import { address, limit } from '@/lib/server/limit';
import { startSession } from '@/lib/server/session';
import { dayKey, isDayKey } from '@/lib/time';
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
  const password = await bcrypt.hash(body.password as string, 10);

  let user;
  if (body.role === 'doctor') {
    const licenseNumber = readLicense(body);
    if (await Doctor.exists({ licenseNumber })) throw new HttpError(409, 'That license number already has an account.');
    user = await Doctor.create({ ...account, password, role: 'doctor', approval: 'waiting', licenseNumber, specialty: text(body, 'specialty', 'Your specialty', name), experience: 0 });
    await tellAdmins(`Dr. ${account.firstname} ${account.lastname}`);
  } else if (body.role === 'patient') {
    if (!isDayKey(body.birthday) || body.birthday > dayKey(new Date()) || body.birthday < '1900-01-01') throw new HttpError(400, 'Check your date of birth.');
    if (!['male', 'female', 'other'].includes(body.gender as string)) throw new HttpError(400, 'Choose a gender.');
    user = await Patient.create({ ...account, password, role: 'patient', dateOfBirth: new Date(`${body.birthday}T00:00:00Z`), gender: body.gender });
  } else throw new HttpError(400, 'Choose patient or doctor.');

  await startSession(String(user._id));
  return { role: user.role };
});
