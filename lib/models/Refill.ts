import mongoose from 'mongoose';

const id = mongoose.Schema.Types.ObjectId;
const refillSchema = new mongoose.Schema(
  {
    patient: { type: id, ref: 'Patient', required: true },
    doctor: { type: id, ref: 'Doctor', required: true, index: true },
    prescription: { type: id, ref: 'Prescription', required: true },
    medicine: { type: id, required: true },
    note: { type: String, default: '' },
    status: { type: String, enum: ['waiting', 'approved', 'declined'], default: 'waiting' },
    answer: { type: String, default: '' },
    answeredAt: Date,
  },
  { timestamps: true }
);
// One open request per medicine, even when the button is pressed twice at once
refillSchema.index({ medicine: 1 }, { unique: true, partialFilterExpression: { status: 'waiting' } });

export const Refill = mongoose.models.Refill || mongoose.model('Refill', refillSchema);
