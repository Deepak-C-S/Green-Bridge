const express = require('express');
const Chat = require('../models/Chat');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get chat history between two users
router.get('/:userId', auth, async (req, res) => {
  try {
    const otherUserId = req.params.userId;

    // Verify the other user exists
    const otherUser = await User.findById(otherUserId);
    if (!otherUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get chat history (messages between current user and the other user)
    const messages = await Chat.find({
      $or: [
        { sender_id: req.user._id, receiver_id: otherUserId },
        { sender_id: otherUserId, receiver_id: req.user._id }
      ]
    })
    .sort({ createdAt: 1 })
    .populate('sender_id', 'name')
    .populate('receiver_id', 'name');

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get list of users current user has chatted with
router.get('/', auth, async (req, res) => {
  try {
    // Find all unique users the current user has chatted with
    const chatUsers = await Chat.aggregate([
      {
        $match: {
          $or: [
            { sender_id: req.user._id },
            { receiver_id: req.user._id }
          ]
        }
      },
      {
        $group: {
          _id: null,
          users: {
            $addToSet: {
              $cond: {
                if: { $eq: ['$sender_id', req.user._id] },
                then: '$receiver_id',
                else: '$sender_id'
              }
            }
          }
        }
      }
    ]);

    if (!chatUsers.length) {
      return res.json([]);
    }

    // Get user details
    const userIds = chatUsers[0].users;
    const users = await User.find({ _id: { $in: userIds } })
      .select('name email role mobile farm_location')
      .sort({ name: 1 });

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get all users for chat contacts (excluding current user, showing only opposite role)
router.get('/contacts', auth, async (req, res) => {
  try {
    const oppositeRole = req.user.role === 'farmer' ? 'buyer' : 'farmer';
    const users = await User.find({
      _id: { $ne: req.user._id },
      role: oppositeRole
    })
      .select('name email role mobile farm_location')
      .sort({ name: 1 });

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Mark messages as read
router.put('/:userId/read', auth, async (req, res) => {
  try {
    const otherUserId = req.params.userId;

    await Chat.updateMany(
      {
        sender_id: otherUserId,
        receiver_id: req.user._id,
        is_read: false
      },
      {
        is_read: true,
        read_at: new Date()
      }
    );

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get unread message count
router.get('/unread/count', auth, async (req, res) => {
  try {
    const unreadCount = await Chat.countDocuments({
      receiver_id: req.user._id,
      is_read: false
    });

    res.json({ unread_count: unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
