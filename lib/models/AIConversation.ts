import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  kind: { type: String, enum: ['text', 'match', 'urgent', 'crisis'], default: 'text' },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
  matched: [String],
  offline: { type: Boolean, default: false }, // matched by keyword because the AI was unavailable
  timestamp: { type: Date, default: Date.now },
});

const aiConversationSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    about: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', default: null }, // set when it is about someone in their family
    title: { type: String, default: 'New Conversation' },
    messages: [messageSchema],
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const AIConversation =
  mongoose.models.AIConversation ||
  mongoose.model('AIConversation', aiConversationSchema);
