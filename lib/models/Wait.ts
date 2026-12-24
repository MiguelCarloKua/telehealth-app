import mongoose from 'mongoose';

const id = mongoose.Schema.Types.ObjectId;
/** Someone waiting for a time to open on a full day. */
const waitSchema = new mongoose.Schema(
  {
    patient: { type: id, ref: 'Patient', required: true },
    doctor: { type: id, ref: 'Doctor', required: true },
    date: { type: String, required: true },
    told: { type: Boolean, default: false }, // told about the opening there is now. Set back once the day fills up again.
    round: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);
waitSchema.index({ doctor: 1, date: 1, patient: 1 }, { unique: true });

export const Wait = mongoose.models.Wait || mongoose.model('Wait', waitSchema);
