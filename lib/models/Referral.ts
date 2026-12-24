import mongoose from 'mongoose';

const id = mongoose.Schema.Types.ObjectId;
/** One doctor suggesting another. The second doctor sees nothing of the patient until the patient books them. */
const referralSchema = new mongoose.Schema(
  {
    patient: { type: id, ref: 'Patient', required: true, index: true },
    from: { type: id, ref: 'Doctor', required: true },
    to: { type: id, ref: 'Doctor', required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['sent', 'booked', 'dismissed'], default: 'sent' },
    visit: { type: id, ref: 'Appointment', default: null },
  },
  { timestamps: true }
);

export const Referral = mongoose.models.Referral || mongoose.model('Referral', referralSchema);
