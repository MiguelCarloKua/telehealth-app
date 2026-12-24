import mongoose from 'mongoose';

/** One dose a patient marked as taken. */
const doseSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  medicine: { type: mongoose.Schema.Types.ObjectId, required: true }, // the medicine's own id inside its prescription
  date: { type: String, required: true }, // the Philippine day, "2026-06-10"
  slot: { type: String, required: true }, // a part of the day, or a moment for medicines taken when needed
  takenAt: { type: Date, default: Date.now },
});
doseSchema.index({ medicine: 1, date: 1, slot: 1 }, { unique: true });
doseSchema.index({ patient: 1, date: 1 });

export const Dose = mongoose.models.Dose || mongoose.model('Dose', doseSchema);
