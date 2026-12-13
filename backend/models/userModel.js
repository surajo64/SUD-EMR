const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const VALID_ROLES = ['super_admin', 'admin', 'readonly_admin', 'doctor', 'nurse', 'pharmacist', 'lab_technician', 'lab_scientist', 'radiologist', 'ophthalmology_technician', 'ophthalmologist', 'receptionist', 'cashier', 'claim_officer'];

const userSchema = mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    password: {
        type: String,
        required: true,
    },
    role: {
        type: String,
        required: true,
        enum: VALID_ROLES,
    },
    roles: [{
        type: String,
        enum: VALID_ROLES,
    }],
    assignedPharmacy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Pharmacy'
    },
    assignedSpecialityClinic: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SpecialityClinic'
    },
    labSpecialization: {
        type: String,
        enum: ['', 'All Lab Test', 'Hematology', 'Chemical Pathology', 'Microbiology', 'Histopathology', 'Immunology / Serology', 'Blood Transfusion Science']
    },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, {
    timestamps: true,
});

userSchema.pre('validate', function (next) {
    if (Array.isArray(this.roles) && this.roles.length > 0) {
        this.roles = [...new Set(this.roles.filter(Boolean))];
        if (!this.role || !this.roles.includes(this.role)) {
            this.role = this.roles[0];
        }
    } else if (this.role) {
        this.roles = [this.role];
    }
    next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model('User', userSchema);

module.exports = User;
