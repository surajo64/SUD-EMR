const mongoose = require('mongoose');

const ophthalmologyOrderSchema = mongoose.Schema({
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    visit: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },
    charge: { type: mongoose.Schema.Types.ObjectId, ref: 'EncounterCharge' },
    testName: { type: String, required: true },
    result: { type: String },
    status: { type: String, enum: ['pending', 'completed', 'rejected'], default: 'pending' },
    notes: { type: String },
    clinicalDetails: { type: String },

    // Signature tracking
    signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    signedAt: { type: Date },
    lastModifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastModifiedAt: { type: Date },

    // Approval tracking
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },

    // Rejection tracking
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
}, {
    timestamps: true,
});

const OphthalmologyOrder = mongoose.model('OphthalmologyOrder', ophthalmologyOrderSchema);

module.exports = OphthalmologyOrder;
