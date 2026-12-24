import mongoose from 'mongoose';

/** A doctor's own working note on a patient. Kept apart from clinical notes, so no patient screen can ever load it. */
const privateNoteSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    text: { type: String, default: '' },
  },
  { timestamps: true }
);
privateNoteSchema.index({ doctor: 1, patient: 1 }, { unique: true });

export const PrivateNote = mongoose.models.PrivateNote || mongoose.model('PrivateNote', privateNoteSchema);
