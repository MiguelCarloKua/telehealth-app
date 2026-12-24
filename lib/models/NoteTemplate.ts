import mongoose from 'mongoose';

const noteTemplateSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    name: { type: String, required: true },
    complaint: { type: String, default: '' }, findings: { type: String, default: '' }, diagnosis: { type: String, default: '' }, advice: { type: String, default: '' },
  },
  { timestamps: true }
);

export const NoteTemplate = mongoose.models.NoteTemplate || mongoose.model('NoteTemplate', noteTemplateSchema);
