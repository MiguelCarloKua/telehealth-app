import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // Works for both Doctors and Patients
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    type: { type: String, enum: ['appointment', 'prescription', 'system'], default: 'system' }, // from older versions; `kind` replaced it
    kind: { type: String, default: '' },
    link: { type: String, default: '' }, // a page in this app
    // Reminders carry a key, and the unique index stops the same one from being made twice.
    key: { type: String, unique: true, sparse: true },
    // Email for it: waiting, sending or sent. Empty when nobody asked for one.
    mail: { type: String, default: '' },
    mailText: { type: String, default: '' },
    mailTries: { type: Number, default: 0 },
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ mail: 1, createdAt: 1 }, { partialFilterExpression: { mail: 'waiting' } });

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
