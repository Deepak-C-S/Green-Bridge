const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const path = require('path');
const Crop = require('../models/Crop');
const Review = require('../models/Review');
const { auth, farmerOnly } = require('../middleware/auth');
const { sendCropAddedEmail } = require('../utils/email');

const router = express.Router();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/crops/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'crop-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Get all crops with optional filters
router.get('/', async (req, res) => {
  try {
    const { search, category, location, farmer_id } = req.query;
    let query = {};

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }
    if (category) {
      query.category = category;
    }
    if (location) {
      query.farm_location = { $regex: location, $options: 'i' };
    }
    if (farmer_id) {
      query.farmer_id = new mongoose.Types.ObjectId(farmer_id);
    }

    const crops = await Crop.find(query).sort({ createdAt: -1 });

    // Add review count and average rating
    const cropsWithReviews = await Promise.all(crops.map(async (crop) => {
      const reviews = await Review.find({ crop_id: crop._id });
      const avgRating = reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

      return {
        ...crop.toObject(),
        rating: avgRating,
        review_count: reviews.length
      };
    }));

    res.json(cropsWithReviews);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get crops for the authenticated farmer
router.get('/my-crops', auth, farmerOnly, async (req, res) => {
  try {
    const crops = await Crop.find({ farmer_id: req.user._id }).sort({ createdAt: -1 });

    // Add review count and average rating
    const cropsWithReviews = await Promise.all(crops.map(async (crop) => {
      const reviews = await Review.find({ crop_id: crop._id });
      const avgRating = reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

      return {
        ...crop.toObject(),
        rating: avgRating,
        review_count: reviews.length
      };
    }));

    res.json(cropsWithReviews);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get single crop with reviews
router.get('/:id', async (req, res) => {
  try {
    const crop = await Crop.findById(req.params.id);
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    const reviews = await Review.find({ crop_id: req.params.id }).sort({ createdAt: -1 });
    const avgRating = reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

    res.json({
      ...crop.toObject(),
      rating: avgRating,
      reviews: reviews.map(r => ({
        id: r._id,
        buyer_name: r.buyer_name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt
      }))
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add new crop (farmers only)
router.post('/', auth, farmerOnly, upload.single('image'), async (req, res) => {
  try {
    const { name, category, price, quantity, description, health_indicator } = req.body;

    // Get image path if uploaded, otherwise use default
    const imagePath = req.file ? `/uploads/crops/${req.file.filename}` : '/uploads/default-crop.jpg';

    const crop = new Crop({
      name,
      category,
      price: parseFloat(price),
      quantity: parseFloat(quantity),
      description,
      farmer_id: req.user._id,
      farmer_name: req.user.name,
      farm_location: req.user.farm_location || 'Karnataka',
      health_indicator: health_indicator || '',
      image: imagePath
    });

    await crop.save();

    // Send email to farmer
    await sendCropAddedEmail(req.user.email, req.user.name, crop.name, crop.quantity, crop.price);

    res.status(201).json(crop);
  } catch (error) {
    // Handle multer errors
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Maximum size is 5MB.' });
      }
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update crop (farmers only)
router.put('/:id', auth, farmerOnly, upload.single('image'), async (req, res) => {
  try {
    const crop = await Crop.findOne({ _id: req.params.id, farmer_id: req.user._id });
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found or unauthorized' });
    }

    const { name, category, price, quantity, description, health_indicator } = req.body;

    crop.name = name || crop.name;
    crop.category = category || crop.category;
    crop.price = price ? parseFloat(price) : crop.price;
    crop.quantity = quantity ? parseFloat(quantity) : crop.quantity;
    crop.description = description || crop.description;
    crop.health_indicator = health_indicator !== undefined ? health_indicator : crop.health_indicator;

    // Update image if new file uploaded
    if (req.file) {
      crop.image = `/uploads/crops/${req.file.filename}`;
    }

    await crop.save();
    res.json(crop);
  } catch (error) {
    // Handle multer errors
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File too large. Maximum size is 5MB.' });
      }
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete crop (farmers only)
router.delete('/:id', auth, farmerOnly, async (req, res) => {
  try {
    const crop = await Crop.findOneAndDelete({ _id: req.params.id, farmer_id: req.user._id });
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found or unauthorized' });
    }

    res.json({ message: 'Crop deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
