const express = require('express');
const multer = require('multer');
const path = require('path');
const Certificate = require('../models/Certificate');
const Crop = require('../models/Crop');
const { auth, farmerOnly } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/certificates/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image and document files are allowed!'));
    }
  }
});

// Get certificates for a specific crop
router.get('/crop/:cropId', auth, async (req, res) => {
  try {
    const certificates = await Certificate.find({ crop_id: req.params.cropId })
      .populate('farmer_id', 'name')
      .populate('verified_by', 'name')
      .sort({ createdAt: -1 });

    res.json(certificates);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get certificates for authenticated farmer
router.get('/my-certificates', auth, farmerOnly, async (req, res) => {
  try {
    const certificates = await Certificate.find({ farmer_id: req.user._id })
      .populate('crop_id', 'name category')
      .populate('verified_by', 'name')
      .sort({ createdAt: -1 });

    res.json(certificates);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Upload certificate (farmers only)
router.post('/', auth, farmerOnly, upload.single('certificate'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Certificate file is required' });
    }

    const {
      crop_id,
      certificate_type,
      certificate_name,
      issuing_authority,
      certificate_number,
      issue_date,
      expiry_date
    } = req.body;

    // Verify crop belongs to farmer
    const crop = await Crop.findOne({ _id: crop_id, farmer_id: req.user._id });
    if (!crop) {
      return res.status(404).json({ message: 'Crop not found or unauthorized' });
    }

    const certificate = new Certificate({
      crop_id,
      farmer_id: req.user._id,
      certificate_type,
      certificate_name,
      issuing_authority,
      certificate_number,
      issue_date: new Date(issue_date),
      expiry_date: expiry_date ? new Date(expiry_date) : null,
      document_path: req.file.path
    });

    await certificate.save();
    res.status(201).json(certificate);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update certificate verification status (admin only - for now, farmers can update their own)
router.put('/:id/status', auth, farmerOnly, async (req, res) => {
  try {
    const { verification_status, rejection_reason } = req.body;

    const certificate = await Certificate.findOne({
      _id: req.params.id,
      farmer_id: req.user._id
    });

    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found or unauthorized' });
    }

    certificate.verification_status = verification_status;
    if (verification_status === 'rejected' && rejection_reason) {
      certificate.rejection_reason = rejection_reason;
    }

    await certificate.save();

    // Update crop verification status based on certificates
    if (verification_status === 'verified') {
      const Crop = require('../models/Crop');
      await Crop.findByIdAndUpdate(certificate.crop_id, {
        is_verified: true,
        verification_level: certificate.certificate_type === 'organic' ? 'premium' : 'basic'
      });
    }

    res.json(certificate);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete certificate (farmers only)
router.delete('/:id', auth, farmerOnly, async (req, res) => {
  try {
    const certificate = await Certificate.findOneAndDelete({
      _id: req.params.id,
      farmer_id: req.user._id
    });

    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found or unauthorized' });
    }

    // TODO: Delete file from filesystem
    // fs.unlinkSync(certificate.document_path);

    res.json({ message: 'Certificate deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
