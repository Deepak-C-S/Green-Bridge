const express = require('express');
const User = require('../models/User');
const Order = require('../models/Order');
const Crop = require('../models/Crop');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get user profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        mobile: user.mobile,
        dob: user.dob,
        address: user.address,
        farm_location: user.farm_location,
        farm_description: user.farm_description,
        profile_completion: user.profile_completion
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, dob, mobile, address, farm_location, farm_description } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.name = name || user.name;
    user.dob = dob ? new Date(dob) : user.dob;
    user.mobile = mobile || user.mobile;
    user.address = address !== undefined ? address : user.address;

    if (user.role === 'farmer') {
      user.farm_location = farm_location !== undefined ? farm_location : user.farm_location;
      user.farm_description = farm_description !== undefined ? farm_description : user.farm_description;
    }

    // Calculate profile completion
    let completion = 40; // Base for having account
    if (user.dob) completion += user.role === 'farmer' ? 10 : 15;
    if (user.mobile) completion += 10;
    if (user.address) completion += user.role === 'farmer' ? 15 : 30;
    if (user.role === 'farmer') {
      if (user.farm_location) completion += 15;
      if (user.farm_description) completion += 10;
    }
    user.profile_completion = Math.min(completion, 100);

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        mobile: user.mobile,
        dob: user.dob,
        address: user.address,
        farm_location: user.farm_location,
        farm_description: user.farm_description,
        profile_completion: user.profile_completion
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get dashboard analytics (for farmers)
router.get('/analytics', auth, async (req, res) => {
  try {
    if (req.user.role !== 'farmer') {
      return res.status(403).json({ message: 'Access denied. Farmers only.' });
    }

    const farmerOrders = await Order.find({
      'items.farmer_id': req.user._id
    });

    const totalSales = farmerOrders.length;
    const totalRevenue = farmerOrders.reduce((sum, order) => {
      const farmerItems = order.items.filter(item => item.farmer_id.toString() === req.user._id.toString());
      return sum + farmerItems.reduce((itemSum, item) => itemSum + (item.quantity * item.price), 0);
    }, 0);

    // Most sold crop
    const cropSales = {};
    farmerOrders.forEach(order => {
      order.items.filter(item => item.farmer_id.toString() === req.user._id.toString()).forEach(item => {
        cropSales[item.crop_name] = (cropSales[item.crop_name] || 0) + item.quantity;
      });
    });

    const mostSold = Object.keys(cropSales).length > 0
      ? Object.keys(cropSales).reduce((a, b) => cropSales[a] > cropSales[b] ? a : b)
      : '-';

    // Recent orders
    const recentOrders = farmerOrders.slice(-5).reverse().map(order => {
      const farmerItems = order.items.filter(item => item.farmer_id.toString() === req.user._id.toString());
      const itemsText = farmerItems.map(item => `${item.crop_name} (${item.quantity}kg)`).join(', ');
      const itemsTotal = farmerItems.reduce((sum, item) => sum + (item.quantity * item.price), 0);

      return {
        id: order._id,
        buyer_name: order.buyer_name,
        items: itemsText,
        amount: itemsTotal,
        status: order.status,
        date: order.date
      };
    });

    res.json({
      totalSales,
      totalRevenue,
      mostSoldCrop: mostSold,
      totalOrders: totalSales,
      recentOrders
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
