const mongoose = require('mongoose');

const cropSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['Vegetables', 'Fruits', 'Grains', 'Spices', 'Organic']
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  farmer_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  farmer_name: {
    type: String,
    required: true
  },
  farm_location: {
    type: String,
    required: true
  },
  health_indicator: {
    type: String,
    trim: true
  },
  stock_status: {
    type: String,
    enum: ['In Stock', 'Out of Stock'],
    default: 'In Stock'
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  image: {
    type: String,
    default: '/uploads/default-crop.jpg'
  },
  is_verified: {
    type: Boolean,
    default: false
  },
  verification_level: {
    type: String,
    enum: ['none', 'basic', 'premium'],
    default: 'none'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Crop', cropSchema);
