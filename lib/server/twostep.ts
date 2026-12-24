import { User } from '@/lib/models/User';
import { qrCode } from '@/lib/qr';
import { HttpError } from './http';
import { limit } from './limit';
import { notify } from './notify';
import { checkPassword } from './password';
import { hash, type Session } from './session';
import { canEncrypt, decrypt, encrypt, matchCode, newRecoveryCodes, newSecret, plainRecovery, setupLink } from './totp';

type Body = Record<string, unknown>;
interface Row { email: string; twoStep?: { secret?: string; step?: number; draft?: string }; recoveryCodes?: string[] }
const load = (id: string) => User.findById(id).select('email +twoStep +recoveryCodes').lean<Row>();

export async function twoStepState(id: string) {
  const row = await load(id);
  return { on: !!row?.twoStep?.secret, ready: canEncrypt(), codesLeft: row?.recoveryCodes?.length ?? 0 };
}
export const hasTwoStep = async (id: string) => !!(await load(id))?.twoStep?.secret;

/** True once for each code. Both checks happen in the update itself, so two logins at the same moment can't share one. */
export async function spendCode(id: string, given: unknown): Promise<boolean> {
  await limit(`code|${id}`, 8, 15, 'Too many wrong codes. Wait 15 minutes and try again.');
  if (typeof given !== 'string') throw new HttpError(400, 'Enter the code.');
  const row = await load(id), stored = row?.twoStep?.secret;
  if (!stored) return false;
  if (!canEncrypt()) throw new HttpError(503, 'Two-step login isn’t working on this server right now. Try again later.');
  const step = matchCode(decrypt(stored), given.replace(/\s/g, ''));
  if (step !== null) return (await User.updateOne({ _id: id, 'twoStep.secret': stored, 'twoStep.step': { $lt: step } }, { $set: { 'twoStep.step': step } })).modifiedCount === 1;
  const code = plainRecovery(given);
  if (code.length !== 10) return false;
  const used = await User.updateOne({ _id: id, recoveryCodes: hash(code) }, { $pull: { recoveryCodes: hash(code) } });
  if (used.modifiedCount) await notify(id, 'security', { title: 'A recovery code was used', message: `Someone logged in with one of your recovery codes. ${Math.max(0, (row.recoveryCodes?.length ?? 1) - 1)} are left. If it wasn’t you, change your password.`, link: '/settings/security' });
  return used.modifiedCount === 1;
}

async function giveCodes(id: string) {
  const codes = newRecoveryCodes();
  await User.updateOne({ _id: id }, { $set: { recoveryCodes: codes.map((code) => hash(plainRecovery(code))) } });
  return codes;
}
export async function changeTwoStep(session: Session, body: Body) {
  const id = session.id;
  if (!canEncrypt()) throw new HttpError(503, 'Two-step login isn’t set up on this server yet.');
  switch (body.action) {
    case 'start': {
      await checkPassword(id, body.password);
      if (await hasTwoStep(id)) throw new HttpError(409, 'Two-step login is already on.');
      const secret = newSecret(), { email } = (await load(id))!;
      await User.updateOne({ _id: id }, { $set: { 'twoStep.draft': encrypt(secret) } });
      const link = setupLink(email, secret);
      return { secret, link, qr: qrCode(link).map((row) => row.map((dark) => (dark ? '1' : '0')).join('')) };
    }
    case 'confirm': {
      await limit(`code|${id}`, 8, 15, 'Too many wrong codes. Wait 15 minutes and try again.');
      const draft = (await load(id))?.twoStep?.draft;
      if (!draft) throw new HttpError(409, 'Start again to get a new key.');
      const step = typeof body.code === 'string' ? matchCode(decrypt(draft), body.code.replace(/\s/g, '')) : null;
      if (step === null) throw new HttpError(400, 'That code is not right. Check that your phone’s clock is correct, then type the newest code.');
      const saved = await User.updateOne({ _id: id, 'twoStep.draft': draft }, { $set: { 'twoStep.secret': draft, 'twoStep.step': step, 'twoStep.since': new Date() }, $unset: { 'twoStep.draft': 1 } });
      if (!saved.modifiedCount) throw new HttpError(409, 'Start again to get a new key.');
      await notify(id, 'security', { title: 'Two-step login is on', message: 'Logging in now needs a code from your authenticator app.', link: '/settings/security' });
      return { codes: await giveCodes(id) };
    }
    case 'codes':
      await checkPassword(id, body.password);
      if (!(await hasTwoStep(id))) throw new HttpError(409, 'Turn on two-step login first.');
      return { codes: await giveCodes(id) };
    case 'off':
      await checkPassword(id, body.password);
      if (!(await spendCode(id, body.code))) throw new HttpError(400, 'That code is not right. Use the newest one from your app, or a recovery code.');
      await User.updateOne({ _id: id }, { $unset: { twoStep: 1, recoveryCodes: 1 } });
      await notify(id, 'security', { title: 'Two-step login is off', message: 'Your password alone now opens your account. If this wasn’t you, change it right away.', link: '/settings/security' });
      return;
    default: throw new HttpError(400, 'The request was not valid.');
  }
}
