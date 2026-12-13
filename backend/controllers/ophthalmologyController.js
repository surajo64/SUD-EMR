const OphthalmologyOrder = require('../models/ophthalmologyOrderModel');
const EncounterCharge = require('../models/encounterChargeModel');
const Patient = require('../models/patientModel');
const Visit = require('../models/visitModel');
const Receipt = require('../models/receiptModel');
const { isPatientAdmitted } = require('../utils/admissionUtils');
const { hasRole } = require('../utils/roleUtils');

// @desc    Create new ophthalmology order
// @route   POST /api/ophthalmology
// @access  Private (Doctor or Ophthalmology Staff for External)
const createOphthalmologyOrder = async (req, res) => {
    const { patientId, visitId, chargeId, testName, notes, clinicalDetails } = req.body;

    // Check permissions
    if (hasRole(req.user, 'doctor', 'admin', 'super_admin')) {
        if (hasRole(req.user, 'doctor') && !hasRole(req.user, 'admin', 'super_admin')) {
            const charges = await EncounterCharge.find({ encounter: visitId }).populate('charge');
            const hasUnpaid = charges.some(c => c.charge && c.charge.type === 'consultation' && c.status === 'pending');
            if (hasUnpaid) {
                return res.status(402).json({ message: 'Access denied: Patient has unpaid consultation charges. Please direct them to the cashier.' });
            }
        }
    } else if (hasRole(req.user, 'ophthalmology_technician', 'ophthalmologist')) {
        const visit = await Visit.findById(visitId);
        if (!visit || (visit.type !== 'External Investigation' && visit.type !== 'External Ophthalmology')) {
            return res.status(403).json({ message: 'Ophthalmology staff can only order for External Investigations.' });
        }
    } else {
        return res.status(403).json({ message: 'Not authorized to order ophthalmology investigations.' });
    }

    const order = await OphthalmologyOrder.create({
        doctor: req.user._id,
        patient: patientId,
        visit: visitId,
        charge: chargeId,
        testName,
        notes,
        clinicalDetails,
    });

    res.status(201).json(order);
};

// @desc    Get all ophthalmology orders
// @route   GET /api/ophthalmology
// @access  Private
const getOphthalmologyOrders = async (req, res) => {
    const orders = await OphthalmologyOrder.find({})
        .populate('doctor', 'name')
        .populate('patient', 'name mrn contact age gender')
        .populate('visit', 'type createdAt')
        .populate('charge', 'status')
        .populate('signedBy', 'name')
        .populate('lastModifiedBy', 'name')
        .populate('approvedBy', 'name')
        .populate('rejectedBy', 'name')
        .sort({ createdAt: -1 });

    // Only ophthalmology staff can view raw results prior to approval
    const isOphthStaff = hasRole(req.user, 'ophthalmology_technician', 'ophthalmologist');

    const sanitizedOrders = orders.map(order => {
        const orderObj = order.toObject ? order.toObject() : { ...order };
        if (!isOphthStaff && !orderObj.approvedBy) {
            delete orderObj.result;
        }
        return orderObj;
    });

    res.json(sanitizedOrders);
};

// @desc    Get ophthalmology orders by visit
// @route   GET /api/ophthalmology/visit/:id
// @access  Private
const getOphthalmologyOrdersByVisit = async (req, res) => {
    const orders = await OphthalmologyOrder.find({ visit: req.params.id })
        .populate('patient', 'name mrn contact age gender')
        .populate('doctor', 'name')
        .populate('charge', 'status')
        .populate('signedBy', 'name')
        .populate('lastModifiedBy', 'name')
        .populate('approvedBy', 'name')
        .populate('rejectedBy', 'name')
        .populate('visit', 'type createdAt')
        .sort({ createdAt: -1 });

    const isOphthStaff = hasRole(req.user, 'ophthalmology_technician', 'ophthalmologist');

    const sanitizedOrders = orders.map(order => {
        const orderObj = order.toObject ? order.toObject() : { ...order };
        if (!isOphthStaff && !orderObj.approvedBy) {
            delete orderObj.result;
        }
        return orderObj;
    });

    res.json(sanitizedOrders);
};

// @desc    Update ophthalmology result
// @route   PUT /api/ophthalmology/:id/result
// @access  Private (Ophthalmology Tech / Ophthalmologist)
const updateOphthalmologyResult = async (req, res) => {
    const { result } = req.body;
    const order = await OphthalmologyOrder.findById(req.params.id);

    if (order) {
        const isFirstSave = !order.result || order.status === 'pending';

        order.result = result;
        order.status = 'completed';

        if (isFirstSave) {
            order.signedBy = req.user._id;
            order.signedAt = new Date();
        } else {
            order.lastModifiedBy = req.user._id;
            order.lastModifiedAt = new Date();
        }

        // Ophthalmologists can also approve upon saving
        if (req.body.autoApprove && hasRole(req.user, 'ophthalmologist')) {
            order.approvedBy = req.user._id;
            order.approvedAt = new Date();
        }

        await order.save();

        const updatedOrder = await OphthalmologyOrder.findById(order._id)
            .populate('patient', 'name mrn')
            .populate('signedBy', 'name')
            .populate('lastModifiedBy', 'name')
            .populate('approvedBy', 'name')
            .populate('rejectedBy', 'name');

        res.json(updatedOrder);
    } else {
        res.status(404).json({ message: 'Order not found' });
    }
};

// @desc    Approve ophthalmology result
// @route   PUT /api/ophthalmology/:id/approve
// @access  Private (Ophthalmologist)
const approveOphthalmologyResult = async (req, res) => {
    const order = await OphthalmologyOrder.findById(req.params.id);

    if (order) {
        if (!hasRole(req.user, 'ophthalmologist')) {
            return res.status(403).json({ message: 'Only Ophthalmologists can approve results.' });
        }

        order.approvedBy = req.user._id;
        order.approvedAt = new Date();

        const updatedOrder = await order.save();

        await updatedOrder.populate('patient', 'name mrn');
        await updatedOrder.populate('signedBy', 'name');
        await updatedOrder.populate('approvedBy', 'name');

        res.json(updatedOrder);
    } else {
        res.status(404).json({ message: 'Order not found' });
    }
};

// @desc    Reject ophthalmology result
// @route   PUT /api/ophthalmology/:id/reject
// @access  Private (Ophthalmologist)
const rejectOphthalmologyResult = async (req, res) => {
    const { reason } = req.body;
    const order = await OphthalmologyOrder.findById(req.params.id);

    if (order) {
        if (!hasRole(req.user, 'ophthalmologist')) {
            return res.status(403).json({ message: 'Only Ophthalmologists can reject results.' });
        }

        order.status = 'rejected';
        order.rejectionReason = reason;
        order.rejectedBy = req.user._id;
        order.rejectedAt = new Date();
        order.approvedBy = null;
        order.approvedAt = null;

        await order.save();
        const updatedOrder = await OphthalmologyOrder.findById(order._id)
            .populate('signedBy', 'name')
            .populate('rejectedBy', 'name');

        res.json(updatedOrder);
    } else {
        res.status(404).json({ message: 'Order not found' });
    }
};

// @desc    Delete ophthalmology order
// @route   DELETE /api/ophthalmology/:id
// @access  Private (Doctor or Admin)
const deleteOphthalmologyOrder = async (req, res) => {
    const order = await OphthalmologyOrder.findById(req.params.id);

    if (!order) {
        return res.status(404).json({ message: 'Order not found' });
    }

    if (!hasRole(req.user, 'admin', 'super_admin') && order.doctor.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized to delete this order.' });
    }

    if (order.charge) {
        const encounterCharge = await EncounterCharge.findById(order.charge);
        if (encounterCharge) {
            if (encounterCharge.status !== 'pending') {
                return res.status(400).json({ message: 'Cannot delete order because the charge has already been processed (paid or cancelled).' });
            }
            await encounterCharge.deleteOne();
        }
    }

    await order.deleteOne();
    res.json({ message: 'Ophthalmology order and associated pending charge deleted.' });
};

// @desc    Process a direct/walk-in POS sale at Ophthalmology
// @route   POST /api/ophthalmology/pos-sale
// @access  Private (Ophthalmology Staff)
const processDirectSale = async (req, res) => {
    try {
        const { patientId, customerName, age, gender, items, discount, tax, paymentMethod } = req.body;

        if (!patientId && (!customerName || !customerName.trim())) {
            return res.status(400).json({ message: 'Customer name is required.' });
        }

        if (!items || items.length === 0) {
            return res.status(400).json({ message: 'No items selected.' });
        }

        let subtotal = 0;
        for (const item of items) {
            subtotal += parseFloat(item.price) || 0;
        }

        const discountAmt = parseFloat(discount) || 0;
        const taxAmt = parseFloat(tax) || 0;
        const totalAmount = subtotal - discountAmt + taxAmt;

        let salePatient;
        let finalPaymentMethod = paymentMethod || 'cash';
        let isRetainership = false;

        if (patientId) {
            salePatient = await Patient.findById(patientId);
            if (!salePatient) {
                return res.status(404).json({ message: 'Selected patient not found.' });
            }

            const isRetainershipProvider = ['Retainership', 'Corporate Retainership', 'Family Retainership', 'Joud Alkhair Retainership'].includes(salePatient.provider);

            if (isRetainershipProvider && paymentMethod === 'retainership') {
                isRetainership = true;
                finalPaymentMethod = 'retainership';
            } else if (!isRetainershipProvider && paymentMethod === 'deposit') {
                const isAdmitted = await isPatientAdmitted(salePatient._id);
                if (isAdmitted || salePatient.depositBalance >= totalAmount) {
                    finalPaymentMethod = 'deposit';
                    salePatient.depositBalance -= totalAmount;
                    await salePatient.save();
                } else {
                    finalPaymentMethod = 'cash';
                }
            } else {
                finalPaymentMethod = paymentMethod || 'cash';
                isRetainership = false;
            }
        } else {
            const currentYear = new Date().getFullYear();
            const prefix = `OPH-${currentYear}-`;

            const lastPatient = await Patient.findOne({ mrn: new RegExp(`^${prefix}`) })
                .sort({ mrn: -1 })
                .limit(1);

            let sequence = 1;
            if (lastPatient) {
                const parts = lastPatient.mrn.split('-');
                if (parts.length === 3) {
                    const lastSequence = parseInt(parts[2]);
                    if (!isNaN(lastSequence)) {
                        sequence = lastSequence + 1;
                    }
                }
            }

            const walkInMrn = `${prefix}${sequence.toString().padStart(4, '0')}`;
            salePatient = await Patient.create({
                mrn: walkInMrn,
                name: customerName.trim(),
                age: Number(age) || 0,
                gender: gender || 'Unknown',
                contact: 'Walk-in',
                provider: 'Standard',
                depositBalance: 0,
                isWalkIn: true
            });
        }

        const walkInVisit = await Visit.create({
            patient: salePatient._id,
            doctor: req.user._id,
            type: 'External Ophthalmology',
            status: 'Discharged',
            encounterStatus: 'completed',
            paymentValidated: true,
            reasonForVisit: 'Direct Ophthalmology Purchase (POS)'
        });

        const createdChargeIds = [];

        for (const item of items) {
            const { chargeId, name, price } = item;
            const totalItemAmount = parseFloat(price);

            const patientPortion = isRetainership ? 0 : totalItemAmount;
            const hmoPortion = isRetainership ? totalItemAmount : 0;

            const encounterCharge = await EncounterCharge.create({
                encounter: walkInVisit._id,
                patient: salePatient._id,
                charge: chargeId,
                quantity: 1,
                unitPrice: price,
                totalAmount: totalItemAmount,
                patientPortion,
                hmoPortion,
                status: 'paid',
                addedBy: req.user._id,
                itemType: 'Ophthalmology',
                itemName: name,
                department: 'Ophthalmology'
            });

            createdChargeIds.push(encounterCharge._id);

            await OphthalmologyOrder.create({
                doctor: req.user._id,
                patient: salePatient._id,
                visit: walkInVisit._id,
                charge: encounterCharge._id,
                testName: name,
                status: 'pending'
            });
        }

        const receiptNumber = `POS-OPH-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;

        const receipt = await Receipt.create({
            patient: salePatient._id,
            encounter: walkInVisit._id,
            charges: createdChargeIds,
            amountPaid: totalAmount < 0 ? 0 : totalAmount,
            paymentMethod: finalPaymentMethod,
            cashier: req.user._id,
            receiptNumber,
            validated: true,
            validatedBy: [{
                user: req.user._id,
                department: 'Ophthalmology',
                timestamp: new Date()
            }]
        });

        await EncounterCharge.updateMany(
            { _id: { $in: createdChargeIds } },
            { receipt: receipt._id }
        );

        res.status(201).json({
            receiptNumber,
            totalAmount: totalAmount < 0 ? 0 : totalAmount
        });
    } catch (error) {
        console.error('Ophthalmology POS Sale Error:', error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createOphthalmologyOrder,
    getOphthalmologyOrders,
    getOphthalmologyOrdersByVisit,
    updateOphthalmologyResult,
    approveOphthalmologyResult,
    rejectOphthalmologyResult,
    deleteOphthalmologyOrder,
    processDirectSale,
};
