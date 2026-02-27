const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  crop_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Crop',
    required: true
  },
  farmer_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  certificate_type: {
    type: String,
    enum: ['quality', 'organic', 'pesticide_free', 'gmo_free', 'other'],
    required: true
  },
  certificate_name: {
    type: String,
    required: true,
    trim: true
  },
  issuing_authority: {
    type: String,
    required: true,
    trim: true
  },
  certificate_number: {
    type: String,
    required: true,
    trim: true
  },
  issue_date: {
    type: Date,
    required: true
  },
  expiry_date: {
    type: Date
  },
  document_path: {
    type: String,
    required: true
  },
  verification_status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  },
  verified_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verified_at: {
    type: Date
  },
  rejection_reason: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index for efficient querying
certificateSchema.index({ crop_id: 1 });
certificateSchema.index({ farmer_id: 1 });
certificateSchema.index({ verification_status: 1 });

module.exports = mongoose.model('Certificate', certificateSchema);
