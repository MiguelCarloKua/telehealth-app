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
      unique: true, // <-- Added unique constraint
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
    // SHA-256 of the login cookie, never the cookie itself
    sessionToken: {
      type: String,
      default: null,
      select: false,
    },
  },
  { timestamps: true, discriminatorKey: 'role' }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);