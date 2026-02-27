const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  sender_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  message_type: {
    type: String,
    enum: ['text', 'image', 'file'],
    default: 'text'
  },
  is_read: {
    type: Boolean,
    default: false
  },
  read_at: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for efficient querying
chatSchema.index({ sender_id: 1, receiver_id: 1, createdAt: -1 });
chatSchema.index({ receiver_id: 1, is_read: 1 });

module.exports = mongoose.model('Chat', chatSchema);
