const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema({
  buyer_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  crop_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Crop',
    required: true
  }
}, {
  timestamps: true
});

// Ensure a buyer can't have duplicate crops in wishlist
wishlistSchema.index({ buyer_id: 1, crop_id: 1 }, { unique: true });

module.exports = mongoose.model('Wishlist', wishlistSchema);
