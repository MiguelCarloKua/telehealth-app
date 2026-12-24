import mongoose from 'mongoose';
import { User } from './User';

const doctorSchema = new mongoose.Schema(
  {
    licenseNumber: {
      type: String,
      required: true,
      unique: true,
    },
    // Only an approved doctor can be found, booked, or open a patient's file. Accounts from before this check count as waiting.
    approval: { type: String, enum: ['waiting', 'approved', 'declined'], default: 'waiting' },
    approvalNote: { type: String, default: '' }, // why it was declined, shown to the doctor
    approvalLog: [{ _id: false, status: String, note: String, license: String, at: Date, by: mongoose.Schema.Types.ObjectId, byName: String }],
    specialty: {
      type: String,
      required: true,
    },
    licenseExpires: { type: String, default: null }, // "2028-02-14". Patients can't book past this day.
    languages: [String],
    fee: { type: Number, default: null }, // pesos for one visit, shown only. LinKod takes no payments.
    offers: [{ type: String, enum: ['video', 'live_chat'] }], // empty in older rows, which means both
    buffer: { type: Number, default: 0 }, // minutes of rest after each visit
    pause: { type: { _id: false, startTime: String, endTime: String }, default: null }, // a break every day
    expertiseTags: [
      {
        type: String, // e.g., ["headache", "migraine", "fever", "pediatrics"] for AI matching
      }
    ],
    experience: {
      type: Number,
      required: true,
      min: 0,
    },
    bio: {
      type: String,
      default: '',
    },
    availableSlots: [
      {
        dayOfWeek: String, // "Monday", "Tuesday", etc.
        startTime: String, // "09:00"
        endTime: String, // "17:00"
      },
    ],
    blockedDates: [
      {
        type: String, // Specific dates the doctor is unavailable (holidays, leaves)
      }
    ],
    location: {
      barangay: { type: String, default: '' },
      city: { type: String, default: 'Caloocan' },
      coordinates: {
        lat: { type: Number },
        lng: { type: Number },
      },
    },
    patients: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
      },
    ],
  },
  { timestamps: true }
);

export const Doctor =
  mongoose.models.Doctor || User.discriminators?.doctor || User.discriminator('doctor', doctorSchema);