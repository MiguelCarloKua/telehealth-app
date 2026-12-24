import mongoose from 'mongoose';

/** A link or step that works once. */
const oneTimeTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['reset', 'confirm', 'login'], required: true },
  token: { type: String, required: true, unique: true }, // SHA-256 of what was sent
  email: { type: String, default: '' }, // the address the link was sent to
  expiresAt: { type: Date, required: true, expires: 0 },
});
oneTimeTokenSchema.index({ user: 1, kind: 1 });

export const OneTimeToken = mongoose.models.OneTimeToken || mongoose.model('OneTimeToken', oneTimeTokenSchema);
