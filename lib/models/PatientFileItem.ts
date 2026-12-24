import mongoose from 'mongoose';

const id = mongoose.Schema.Types.ObjectId;
/** What we know about an uploaded file. The bytes are in GridFS. */
const patientFileItemSchema = new mongoose.Schema(
  {
    patient: { type: id, ref: 'Patient', required: true, index: true }, // whose record it is part of
    by: { type: id, ref: 'User', required: true }, // who uploaded it
    byDoctor: { type: Boolean, default: false },
    name: { type: String, required: true },
    kind: { type: String, enum: ['pdf', 'jpeg', 'png', 'webp'], required: true },
    size: { type: Number, required: true },
    file: { type: id, required: true },
    visit: { type: id, ref: 'Appointment', default: null }, // set when it was sent in a visit's chat
    sharedWith: [{ _id: false, doctor: { type: id, ref: 'Doctor' }, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);
patientFileItemSchema.index({ 'sharedWith.doctor': 1, patient: 1 });

export const PatientFileItem = mongoose.models.PatientFileItem || mongoose.model('PatientFileItem', patientFileItemSchema);
