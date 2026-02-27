const express = require('express');
const Review = require('../models/Review');
const Crop = require('../models/Crop');
const { auth, buyerOnly } = require('../middleware/auth');

const router = express.Router();

// Add review (buyers only)
router.post('/', auth, buyerOnly, async (req, res) => {
  try {
    const { crop_id, rating, comment } = req.body;

    // Validate crop exists
    const crop = await Crop.findById(crop_id);
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found' });
    }

    // Check if buyer already reviewed this crop
    const existingReview = await Review.findOne({
      crop_id: crop_id,
      buyer_id: req.user._id
    });

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this crop' });
    }

    const review = new Review({
      crop_id: crop_id,
      buyer_id: req.user._id,
      buyer_name: req.user.name,
      rating: rating,
      comment: comment || ''
    });

    await review.save();
    res.status(201).json(review);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get reviews for a crop
router.get('/crop/:cropId', async (req, res) => {
  try {
    const reviews = await Review.find({ crop_id: req.params.cropId })
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get buyer's reviews
router.get('/my-reviews', auth, buyerOnly, async (req, res) => {
  try {
    const reviews = await Review.find({ buyer_id: req.user._id })
      .populate('crop_id', 'name image_placeholder')
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update review (buyers only)
router.put('/:id', auth, buyerOnly, async (req, res) => {
  try {
    const review = await Review.findOne({
      _id: req.params.id,
      buyer_id: req.user._id
    });

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    const { rating, comment } = req.body;

    review.rating = rating || review.rating;
    review.comment = comment !== undefined ? comment : review.comment;

    await review.save();
    res.json(review);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete review (buyers only)
router.delete('/:id', auth, buyerOnly, async (req, res) => {
  try {
    const review = await Review.findOneAndDelete({
      _id: req.params.id,
      buyer_id: req.user._id
    });

    if (!review) {
      return res.status(404).json({ message: 'Review not found' });
    }

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
