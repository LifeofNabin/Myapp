// backend/models/Room.js (FIXED)

import mongoose from 'mongoose';
const notificationSchema = new mongoose.Schema({
  message: { type: String, required: true },
  created_at: { type: Date, default: Date.now },
  read_by: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, { _id: true });

const roomSchema = new mongoose.Schema({
  title: { 
    type: String, 
    required: true, 
    trim: true, 
    maxlength: 100 
  },
  
  // ⭐️ NEW FIELDS ADDED ⭐️
  subject: {
    type: String,
    required: true,
    trim: true
  },
  expected_duration: {
    type: Number, // Stored in minutes
    required: true,
    min: 10
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  description: { 
    type: String,
    trim: true,
    maxlength: 500
  },
  // ⭐️ END NEW FIELDS ⭐️
  
  code: { 
    type: String, 
    required: true, 
    unique: true, 
    uppercase: true,
    trim: true,
    minlength: 6,
    maxlength: 10,
    index: true
  },
  
  teacher_id: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true
  },
  
  allowed_students: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  
  max_students: {
    type: Number,
    default: 20,
    min: 1,
    max: 50
  },
  
  pdf_path: { 
    type: String,
    default: null
  },
  
  pdf_name: { 
    type: String,
    default: null
  },
  
  pdf_uploaded_at: Date,
  
  is_active: { 
    type: Boolean, 
    default: true,
    index: true
  },
  
  notifications: [notificationSchema],
  
  settings: {
    allow_student_pdfs: { type: Boolean, default: true },
    require_webcam: { type: Boolean, default: true },
    auto_end_sessions: { type: Boolean, default: false },
    session_timeout: { type: Number, default: 120 }
  }
}, { timestamps: true });

// NOTE: All methods and statics (like generateUniqueCode) remain the same

// Only the model definition is shown here for brevity. Ensure you keep all other methods, statics, and indexes.

export default mongoose.model('Room', roomSchema);