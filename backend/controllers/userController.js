const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/userModel');
const { getUserRoles, normalizeRolesInput } = require('../utils/roleUtils');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d',
    });
};

// @desc    Register new user
// @route   POST /api/users
// @access  Public (or Admin only in real app)
const registerUser = async (req, res) => {
    const { name, email, password, role, roles, assignedPharmacy, labSpecialization, assignedSpecialityClinic } = req.body;
    const normalizedRoles = normalizeRolesInput(roles, role);

    if (!name || !email || !password || normalizedRoles.length === 0) {
        return res.status(400).json({ message: 'Please add all fields' });
    }

    const userExists = await User.findOne({ email });

    if (userExists) {
        return res.status(400).json({ message: 'User already exists' });
    }

    const userData = {
        name,
        email,
        password,
        role: normalizedRoles[0],
        roles: normalizedRoles,
    };

    // Only add assignedPharmacy if provided (for pharmacists)
    if (assignedPharmacy) {
        userData.assignedPharmacy = assignedPharmacy;
    }

    if (assignedSpecialityClinic) {
        userData.assignedSpecialityClinic = assignedSpecialityClinic;
    }

    if (labSpecialization) {
        userData.labSpecialization = labSpecialization;
    }

    const user = await User.create(userData);

    if (user) {
        res.status(201).json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            roles: getUserRoles(user),
            assignedPharmacy: user.assignedPharmacy,
            assignedSpecialityClinic: user.assignedSpecialityClinic,
            labSpecialization: user.labSpecialization,
            token: generateToken(user.id),
        });
    } else {
        res.status(400).json({ message: 'Invalid user data' });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email })
        .populate('assignedPharmacy', 'name isMainPharmacy')
        .populate('assignedSpecialityClinic', 'name department');

    if (user && (await user.matchPassword(password))) {
        if (!user.isActive) {
            return res.status(401).json({ message: 'Account is deactivated. Please contact administrator.' });
        }
        res.json({
            _id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            roles: getUserRoles(user),
            assignedPharmacy: user.assignedPharmacy,
            assignedSpecialityClinic: user.assignedSpecialityClinic,
            labSpecialization: user.labSpecialization,
            token: generateToken(user.id),
        });
    } else {
        res.status(401).json({ message: 'Invalid credentials' });
    }
};

// @desc    Get user data
// @route   GET /api/users/me
// @access  Private
const getMe = async (req, res) => {
    res.status(200).json(req.user);
};

// @desc    Get all users
// @route   GET /api/users
// @access  Private (Admin only)
const getAllUsers = async (req, res) => {
    try {
        const users = await User.find({})
            .select('-password')
            .populate('assignedPharmacy', 'name isMainPharmacy')
            .populate('assignedSpecialityClinic', 'name department')
            .sort({ createdAt: -1 });
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all doctors
// @route   GET /api/users/doctors
// @access  Private
const getDoctors = async (req, res) => {
    try {
        const doctors = await User.find({ $or: [{ role: 'doctor' }, { roles: 'doctor' }] })
            .select('-password')
            .populate('assignedSpecialityClinic', 'name department')
            .sort({ name: 1 });
        res.json(doctors);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private (Admin only)
const updateUser = async (req, res) => {
    try {
        const { name, email, role, roles, isActive, assignedPharmacy, labSpecialization, assignedSpecialityClinic } = req.body;

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Check if email is being changed and if it's already taken
        if (email && email !== user.email) {
            const emailExists = await User.findOne({ email });
            if (emailExists) {
                return res.status(400).json({ message: 'Email already in use' });
            }
        }

        user.name = name || user.name;
        user.email = email || user.email;
        if (Array.isArray(roles) && roles.length > 0) {
            const normalizedRoles = normalizeRolesInput(roles);
            user.roles = normalizedRoles;
            user.role = normalizedRoles[0];
        } else if (role) {
            user.role = role;
            user.roles = [role];
        }
        if (isActive !== undefined) user.isActive = isActive;

        // Handle pharmacy assignment
        if (assignedPharmacy !== undefined) {
            user.assignedPharmacy = assignedPharmacy || null;
        }

        // Handle speciality clinic assignment
        if (assignedSpecialityClinic !== undefined) {
            user.assignedSpecialityClinic = assignedSpecialityClinic || null;
        }

        if (labSpecialization !== undefined) {
            user.labSpecialization = labSpecialization;
        }

        const updatedUser = await user.save();
        await updatedUser.populate('assignedPharmacy', 'name isMainPharmacy');
        await updatedUser.populate('assignedSpecialityClinic', 'name department');

        res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            roles: getUserRoles(updatedUser),
            isActive: updatedUser.isActive,
            assignedPharmacy: updatedUser.assignedPharmacy,
            assignedSpecialityClinic: updatedUser.assignedSpecialityClinic,
            labSpecialization: updatedUser.labSpecialization
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete/Deactivate user
// @route   DELETE /api/users/:id
// @access  Private (Admin only)
const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Prevent deleting yourself
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({ message: 'Cannot delete your own account' });
        }

        // Soft delete - just deactivate
        user.isActive = false;
        await user.save();

        res.json({ message: 'User deactivated successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Activate user
// @route   PUT /api/users/:id/activate
// @access  Private (Admin only)
const activateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.isActive = true;
        await user.save();

        res.json({ message: 'User activated successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Reset user password
// @route   POST /api/users/:id/reset-password
// @access  Private (Admin only)
const resetUserPassword = async (req, res) => {
    try {
        const { newPassword } = req.body;

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        user.password = newPassword;
        await user.save();

        res.json({ message: 'Password reset successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Change user password
// @route   PUT /api/users/profile/password
// @access  Private
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (!(await user.matchPassword(currentPassword))) {
            return res.status(401).json({ message: 'Incorrect current password' });
        }

        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters' });
        }

        user.password = newPassword;
        await user.save();

        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    registerUser,
    loginUser,
    getMe,
    getAllUsers,
    updateUser,
    deleteUser,
    activateUser,
    resetUserPassword,
    getDoctors,
    changePassword,
};
