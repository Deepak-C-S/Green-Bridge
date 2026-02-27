 const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

const sendEmail = async (to, subject, html) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to,
      subject,
      html
    };

    await transporter.sendMail(mailOptions);
    console.log('Email sent successfully');
  } catch (error) {
    console.error('Error sending email:', error);
  }
};

const sendCropAddedEmail = async (farmerEmail, farmerName, cropName, quantity, price) => {
  const subject = 'Crop Added Successfully';
  const html = `
    <h2>Hello ${farmerName},</h2>
    <p>Your crop has been added successfully!</p>
    <p><strong>Crop Details:</strong></p>
    <ul>
      <li>Name: ${cropName}</li>
      <li>Quantity: ${quantity}</li>
      <li>Price: ₹${price}</li>
    </ul>
    <p>Thank you for using Green Bridge!</p>
  `;
  await sendEmail(farmerEmail, subject, html);
};

const sendOrderPlacedEmail = async (buyerEmail, buyerName, farmerEmail, farmerName, orderDetails) => {
  // Email to buyer
  const buyerSubject = 'Order Placed Successfully';
  const buyerHtml = `
    <h2>Hello ${buyerName},</h2>
    <p>Your order has been placed successfully!</p>
    <p><strong>Order Details:</strong></p>
    <ul>
      ${orderDetails.items.map(item => `<li>${item.crop_name} - Quantity: ${item.quantity} - Price: ₹${item.price}</li>`).join('')}
    </ul>
    <p><strong>Total: ₹${orderDetails.total}</strong></p>
    <p>Delivery Address: ${orderDetails.address}</p>
    <p>You will receive updates on your order status.</p>
    <p>Thank you for shopping with Green Bridge!</p>
  `;
  await sendEmail(buyerEmail, buyerSubject, buyerHtml);

  // Email to farmer
  const farmerSubject = 'New Order Received';
  const farmerHtml = `
    <h2>Hello ${farmerName},</h2>
    <p>You have received a new order!</p>
    <p><strong>Order Details:</strong></p>
    <ul>
      ${orderDetails.items.map(item => `<li>${item.crop_name} - Quantity: ${item.quantity} - Price: ₹${item.price}</li>`).join('')}
    </ul>
    <p><strong>Total: ₹${orderDetails.total}</strong></p>
    <p>Buyer: ${buyerName}</p>
    <p>Delivery Address: ${orderDetails.address}</p>
    <p>Please process the order and update the status.</p>
    <p>Thank you for using Green Bridge!</p>
  `;
  await sendEmail(farmerEmail, farmerSubject, farmerHtml);
};

const sendOrderDeliveredEmail = async (buyerEmail, buyerName, orderId) => {
  const subject = 'Order Delivered Successfully';
  const html = `
    <h2>Hello ${buyerName},</h2>
    <p>Your order has been delivered successfully!</p>
    <p><strong>Order ID: ${orderId}</strong></p>
    <p>We hope you are satisfied with your purchase. Please leave a review if you haven't already.</p>
    <p>Thank you for shopping with Green Bridge!</p>
  `;
  await sendEmail(buyerEmail, subject, html);
};

module.exports = {
  sendCropAddedEmail,
  sendOrderPlacedEmail,
  sendOrderDeliveredEmail
};
