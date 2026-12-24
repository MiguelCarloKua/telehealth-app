import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema(
  {
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: false, // Optional — prescriptions can be issued outside a formal session
      default: null,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    medications: [
      {
        name: {
          type: String,
          required: true,
        },
        dosage: {
          type: String,
          required: true,
        },
        frequency: {
          type: String,
          required: true,
        },
        duration: {
          type: String,
          required: true,
        },
        instructions: String,
        // Kept by the patient
        parts: { type: [String], default: undefined }, // when they take it. Not set means a guess from `frequency`.
        remind: { type: Boolean, default: true },
        ended: { type: String, default: null }, // the day they stopped, or the day a refill took over
        refilled: { type: Boolean, default: false },
        allergyChecked: { type: Boolean, default: false }, // the doctor prescribed it after a warning
      },
    ],
    issuedDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: Date,
    status: {
      type: String,
      enum: ['active', 'expired', 'fulfilled'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export const Prescription =
  mongoose.models.Prescription ||
  mongoose.model('Prescription', prescriptionSchema);
