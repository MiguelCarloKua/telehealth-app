import mongoose from 'mongoose';

/** One logged-in device. */
const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  token: { type: String, required: true, unique: true }, // SHA-256 of the login cookie, never the cookie itself
  device: { type: String, default: '' }, // "Chrome on Windows". Addresses are not kept.
  createdAt: { type: Date, default: Date.now },
  seenAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema);
