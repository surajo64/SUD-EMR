const express = require('express');
const router = express.Router();
const {
    createOphthalmologyOrder,
    getOphthalmologyOrders,
    getOphthalmologyOrdersByVisit,
    updateOphthalmologyResult,
    approveOphthalmologyResult,
    rejectOphthalmologyResult,
    deleteOphthalmologyOrder,
    processDirectSale
} = require('../controllers/ophthalmologyController');
const { protect, ophthalmologist } = require('../middleware/authMiddleware');

router.route('/')
    .post(protect, createOphthalmologyOrder)
    .get(protect, getOphthalmologyOrders);

router.get('/visit/:id', protect, getOphthalmologyOrdersByVisit);
router.put('/:id/result', protect, updateOphthalmologyResult);
router.put('/:id/approve', protect, approveOphthalmologyResult);
router.put('/:id/reject', protect, ophthalmologist, rejectOphthalmologyResult);
router.delete('/:id', protect, deleteOphthalmologyOrder);
router.post('/pos-sale', protect, processDirectSale);

module.exports = router;
