const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
require('dotenv').config();

const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve static files (HTML, CSS, JS)

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB connection error:', err))
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/crops', require('./routes/crops'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));
app.use('/api/wishlist', require('./routes/wishlist'));
app.use('/api/reviews', require('./routes/reviews'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/certificates', require('./routes/certificates'));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join user-specific room
  socket.on('join', (userId) => {
    socket.join(userId);
    console.log(`User ${userId} joined room`);
  });

  // Handle private messages
  socket.on('private_message', async (data) => {
    try {
      const { sender_id, receiver_id, message, message_type } = data;

      // Save message to database
      const Chat = require('./models/Chat');
      const chatMessage = new Chat({
        sender_id,
        receiver_id,
        message,
        message_type: message_type || 'text'
      });

      await chatMessage.save();

      // Emit to receiver's room
      io.to(receiver_id).emit('receive_message', {
        id: chatMessage._id,
        sender_id: chatMessage.sender_id,
        receiver_id: chatMessage.receiver_id,
        message: chatMessage.message,
        message_type: chatMessage.message_type,
        createdAt: chatMessage.createdAt
      });

      // Also emit back to sender for confirmation
      io.to(sender_id).emit('message_sent', {
        id: chatMessage._id,
        sender_id: chatMessage.sender_id,
        receiver_id: chatMessage.receiver_id,
        message: chatMessage.message,
        message_type: chatMessage.message_type,
        createdAt: chatMessage.createdAt
      });

    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('message_error', { error: 'Failed to send message' });
    }
  });

  // Handle typing indicators
  socket.on('typing', (data) => {
    socket.to(data.receiver_id).emit('user_typing', {
      sender_id: data.sender_id,
      is_typing: data.is_typing
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;