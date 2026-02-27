const express = require('express');
const Wishlist = require('../models/Wishlist');
const Crop = require('../models/Crop');
const { auth, buyerOnly } = require('../middleware/auth');

const router = express.Router();

// Get buyer's wishlist
router.get('/', auth, buyerOnly, async (req, res) => {
  try {
    const wishlistItems = await Wishlist.find({ buyer_id: req.user._id })
      .populate('crop_id')
      .sort({ createdAt: -1 });

    // Filter out any crops that might have been deleted
    const validItems = wishlistItems.filter(item => item.crop_id);

    res.json(validItems.map(item => item.crop_id));
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add crop to wishlist
router.post('/:cropId', auth, buyerOnly, async (req, res) => {
  try {
    const crop = await Crop.findById(req.params.cropId);
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    // Check if already in wishlist
    const existingItem = await Wishlist.findOne({
      buyer_id: req.user._id,
      crop_id: req.params.cropId
    });

    if (existingItem) {
      return res.status(400).json({ message: 'Crop already in wishlist' });
    }

    const wishlistItem = new Wishlist({
      buyer_id: req.user._id,
      crop_id: req.params.cropId
    });

    await wishlistItem.save();
    res.status(201).json({ message: 'Added to wishlist' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Crop already in wishlist' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Remove crop from wishlist
router.delete('/:cropId', auth, buyerOnly, async (req, res) => {
  try {
    const result = await Wishlist.findOneAndDelete({
      buyer_id: req.user._id,
      crop_id: req.params.cropId
    });

    if (!result) {
      return res.status(404).json({ message: 'Item not found in wishlist' });
    }

    res.json({ message: 'Removed from wishlist' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Check if crop is in wishlist
router.get('/check/:cropId', auth, buyerOnly, async (req, res) => {
  try {
    const item = await Wishlist.findOne({
      buyer_id: req.user._id,
      crop_id: req.params.cropId
    });

    res.json({ inWishlist: !!item });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
