import mongoose from 'mongoose';

export enum UserRole {
  DOCTOR = 'doctor',
  PATIENT = 'patient',
  ADMIN = 'admin', // made with `npm run admin`, never by signing up
}

const userSchema = new mongoose.Schema(
  {
    firstname: {
      type: String,
      required: true,
    },
    lastname: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
    profileImage: {
      type: String,
      default: null,
    },
    // A drawn portrait, used by the sample accounts instead of photos of real people
    face: { type: mongoose.Schema.Types.Mixed, default: null },
    closedAt: { type: Date, default: null },
    emailConfirmedAt: { type: Date, default: null }, // accounts from before this existed count as not confirmed
    prefs: { type: mongoose.Schema.Types.Mixed, default: undefined }, // only what was changed. lib/settings.ts fills in the rest.
    // Second login step. The secret is encrypted with APP_SECRET, and `step` stops a code from working twice.
    twoStep: { type: { _id: false, secret: String, step: { type: Number, default: 0 }, since: Date, draft: String }, default: undefined, select: false },
    recoveryCodes: { type: [String], default: undefined, select: false }, // SHA-256 of each unused code
  },
  { timestamps: true, discriminatorKey: 'role' }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);