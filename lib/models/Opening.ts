import mongoose from 'mongoose';

const id = mongoose.Schema.Types.ObjectId;
/** Each time a doctor opened something of a patient's. Openings within the same hour are counted on one row. */
const openingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  patient: { type: id, ref: 'Patient', required: true },
  doctor: { type: id, ref: 'Doctor', required: true },
  doctorName: { type: String, required: true }, // kept as it was, in case the account closes
  what: { type: String, enum: ['glance', 'file', 'document'], required: true },
  name: { type: String, default: '' },
  at: { type: Date, required: true },
  times: { type: Number, default: 0 },
});
openingSchema.index({ patient: 1, at: -1 });

export const Opening = mongoose.models.Opening || mongoose.model('Opening', openingSchema);
