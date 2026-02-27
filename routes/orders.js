const express = require('express');
const Order = require('../models/Order');
const Crop = require('../models/Crop');
const User = require('../models/User');
const { auth, farmerOnly, buyerOnly } = require('../middleware/auth');
const { sendOrderPlacedEmail, sendOrderDeliveredEmail } = require('../utils/email');

const router = express.Router();

// Get orders (different logic for farmers and buyers)
router.get('/', auth, async (req, res) => {
  try {
    let orders;
    if (req.user.role === 'farmer') {
      // Farmers see orders for their crops
      orders = await Order.find({
        'items.farmer_id': req.user._id
      }).sort({ createdAt: -1 });
    } else {
      // Buyers see their own orders with farmer contact info
      orders = await Order.find({ buyer_id: req.user._id })
        .populate('items.farmer_id', 'name mobile')
        .sort({ createdAt: -1 });
    }

    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Place order (buyers only)
router.post('/', auth, buyerOnly, async (req, res) => {
  try {
    const { items, address } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'No items in order' });
    }

    let total = 0;
    const orderItems = [];

    for (const item of items) {
      const crop = await Crop.findById(item.crop_id);
      if (!crop) {
        return res.status(404).json({ message: `Crop ${item.crop_id} not found` });
      }

      if (crop.quantity < item.quantity) {
        return res.status(400).json({ message: `Insufficient quantity for ${crop.name}` });
      }

      // Reduce crop quantity
      crop.quantity -= item.quantity;
      await crop.save();

      orderItems.push({
        crop_id: crop._id,
        crop_name: crop.name,
        farmer_id: crop.farmer_id,
        quantity: item.quantity,
        price: crop.price
      });

      total += item.quantity * crop.price;
    }

    const order = new Order({
      buyer_id: req.user._id,
      buyer_name: req.user.name,
      items: orderItems,
      total,
      address: address || req.user.address
    });

    await order.save();

    // Send emails
    const buyer = await User.findById(req.user._id);
    const farmerIds = [...new Set(orderItems.map(item => item.farmer_id.toString()))];
    for (const farmerId of farmerIds) {
      const farmer = await User.findById(farmerId);
      if (farmer) {
        await sendOrderPlacedEmail(buyer.email, buyer.name, farmer.email, farmer.name, order);
      }
    }

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update order status (farmers only)
router.put('/:id/status', auth, farmerOnly, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      'items.farmer_id': req.user._id
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found or unauthorized' });
    }

    order.status = status;
    await order.save();

    // Send email if delivered
    if (status === 'Delivered') {
      const buyer = await User.findById(order.buyer_id);
      if (buyer) {
        await sendOrderDeliveredEmail(buyer.email, buyer.name, order._id);
      }
      // Also send to the farmer who marked it delivered
      await sendOrderDeliveredEmail(req.user.email, req.user.name, order._id);
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get single order
router.get('/:id', auth, async (req, res) => {
  try {
    let order;
    if (req.user.role === 'farmer') {
      order = await Order.findOne({
        _id: req.params.id,
        'items.farmer_id': req.user._id
      });
    } else {
      order = await Order.findOne({
        _id: req.params.id,
        buyer_id: req.user._id
      }).populate('items.farmer_id', 'name mobile');
    }

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
