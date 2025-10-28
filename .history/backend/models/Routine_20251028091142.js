// FILE PATH: backend/models/Routine.js
// Complete Routine Model for Self-Study Sessions

import mongoose from 'mongoose';

// -----------------------------------------------------------
// SUB-SCHEMA: Subject tracking within a routine
// -----------------------------------------------------------
const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  target_hours: {
    type: Number,
    required: true,
    min: 0,
  },
  actual_hours: {
    type: Number,
    default: 0,
    min: 0,
  },
  last_studied: {
    type: Date,
  },
}, { _id: false });

// -----------------------------------------------------------
// SUB-SCHEMA: Daily schedule times
// -----------------------------------------------------------
const timeSlotSchema = new mongoose.Schema({
  start: {
    type: String, // Format: "HH:MM" (e.g., "09:00")
    required: true,
    validate: {
      validator: function(v) {
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v);
      },
      message: 'Time must be in HH:MM format (24-hour)',
    },
  },
  end: {
    type: String, // Format: "HH:MM"
    required: true,
    validate: {
      validator: function(v) {
        return /^([01]\d|2[0-3]):([0-5]\d)$/.test(v);
      },
      message: 'Time must be in HH:MM format (24-hour)',
    },
  },
}, { _id: false });

// -----------------------------------------------------------
// MAIN SCHEMA: Routine
// -----------------------------------------------------------
const routineSchema = new mongoose.Schema({
  // Owner
  student_id: {
    type: String,
    ref: 'User',
    required: [true, 'Student ID is required'],
    index: true,
  },

  // Basic Info
  title: {
    type: String,
    required: [true, 'Routine title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters'],
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
  },

  // Type and Duration
  type: {
    type: String,
    enum: ['daily', 'weekly', 'monthly', 'custom'],
    default: 'daily',
  },
  start_date: {
    type: Date,
    required: true,
    default: Date.now,
  },
  end_date: {
    type: Date,
    required: true,
    validate: {
      validator: function(value) {
        return value > this.start_date;
      },
      message: 'End date must be after start date',
    },
  },

  // Status
  status: {
    type: String,
    enum: ['active', 'completed', 'paused', 'cancelled'],
    default: 'active',
  },
  is_active: {
    type: Boolean,
    default: true,
  },

  // Subjects and Goals
  subjects: [subjectSchema],

  // Schedule
  times: timeSlotSchema,
  
  // Days of week (for weekly routines)
  days_of_week: {
    type: [String],
    enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    default: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
  },

  // PDF/Document for this routine (optional)
  pdf_path: {
    type: String,
  },
  pdf_name: {
    type: String,
  },
  has_pdf: {
    type: Boolean,
    default: false,
  },

  // Progress tracking
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  total_sessions: {
    type: Number,
    default: 0,
  },
  completed_sessions: {
    type: Number,
    default: 0,
  },
  total_study_hours: {
    type: Number,
    default: 0,
  },

  // Reminders and notifications
  reminder_enabled: {
    type: Boolean,
    default: true,
  },
  reminder_time: {
    type: String, // Format: "HH:MM"
  },

  // Notes
  notes: {
    type: String,
    maxlength: 1000,
  },

  // Metadata
  created_at: {
    type: Date,
    default: Date.now,
  },
  updated_at: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true, // Automatically manage createdAt and updatedAt
});

// -----------------------------------------------------------
// INDEXES for better query performance
// -----------------------------------------------------------
routineSchema.index({ student_id: 1, status: 1 });
routineSchema.index({ student_id: 1, start_date: 1 });
routineSchema.index({ start_date: 1, end_date: 1 });

// -----------------------------------------------------------
// INSTANCE METHODS
// -----------------------------------------------------------

/**
 * Calculate progress percentage based on actual vs target hours
 */
routineSchema.methods.calculateProgress = function() {
  if (this.subjects.length === 0) return 0;

  const totalTarget = this.subjects.reduce((sum, s) => sum + s.target_hours, 0);
  const totalActual = this.subjects.reduce((sum, s) => sum + s.actual_hours, 0);

  if (totalTarget === 0) return 0;

  const progress = Math.min(Math.round((totalActual / totalTarget) * 100), 100);
  this.progress = progress;
  return progress;
};

/**
 * Get progress for a specific subject
 */
routineSchema.methods.getSubjectProgress = function(subjectName) {
  const subject = this.subjects.find(s => s.name === subjectName);
  if (!subject || subject.target_hours === 0) return 0;

  return Math.min(Math.round((subject.actual_hours / subject.target_hours) * 100), 100);
};

/**
 * Update actual hours for a subject
 */
routineSchema.methods.updateSubjectHours = function(subjectName, hoursToAdd) {
  const subject = this.subjects.find(s => s.name === subjectName);
  if (subject) {
    subject.actual_hours += hoursToAdd;
    subject.last_studied = new Date();
    this.total_study_hours += hoursToAdd;
    this.calculateProgress();
  }
};

/**
 * Add a new subject to the routine
 */
routineSchema.methods.addSubject = function(name, targetHours) {
  const existingSubject = this.subjects.find(s => s.name === name);
  if (existingSubject) {
    throw new Error('Subject already exists in this routine');
  }

  this.subjects.push({
    name,
    target_hours: targetHours,
    actual_hours: 0,
  });
};

/**
 * Remove a subject from the routine
 */
routineSchema.methods.removeSubject = function(subjectName) {
  this.subjects = this.subjects.filter(s => s.name !== subjectName);
  this.calculateProgress();
};

/**
 * Check if routine is currently scheduled (within time slot)
 */
routineSchema.methods.isScheduledNow = function() {
  const now = new Date();
  const currentDay = now.toLocaleDateString('en-US', { weekday: 'lowercase' });
  const currentTime = now.toTimeString().slice(0, 5); // "HH:MM"

  // Check if today is a scheduled day
  if (!this.days_of_week.includes(currentDay)) {
    return false;
  }

  // Check if current time is within the schedule
  return currentTime >= this.times.start && currentTime <= this.times.end;
};

/**
 * Check if routine has expired
 */
routineSchema.methods.isExpired = function() {
  return new Date() > this.end_date;
};

/**
 * Mark routine as completed
 */
routineSchema.methods.complete = function() {
  this.status = 'completed';
  this.is_active = false;
  this.calculateProgress();
};

/**
 * Get summary statistics
 */
routineSchema.methods.getSummary = function() {
  return {
    title: this.title,
    type: this.type,
    status: this.status,
    progress: this.progress,
    total_study_hours: this.total_study_hours,
    total_sessions: this.total_sessions,
    completed_sessions: this.completed_sessions,
    subjects: this.subjects.map(s => ({
      name: s.name,
      target_hours: s.target_hours,
      actual_hours: s.actual_hours,
      progress: s.target_hours > 0 
        ? Math.round((s.actual_hours / s.target_hours) * 100) 
        : 0,
      last_studied: s.last_studied,
    })),
    days_remaining: Math.ceil((this.end_date - new Date()) / (1000 * 60 * 60 * 24)),
    is_expired: this.isExpired(),
  };
};

// -----------------------------------------------------------
// STATIC METHODS
// -----------------------------------------------------------

/**
 * Get all active routines for a student
 */
routineSchema.statics.getActiveRoutines = function(studentId) {
  return this.find({
    student_id: studentId,
    status: 'active',
    is_active: true,
    end_date: { $gte: new Date() },
  }).sort({ start_date: -1 });
};

/**
 * Get routines scheduled for today
 */
routineSchema.statics.getTodayRoutines = function(studentId) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'lowercase' });
  
  return this.find({
    student_id: studentId,
    status: 'active',
    is_active: true,
    days_of_week: today,
    start_date: { $lte: new Date() },
    end_date: { $gte: new Date() },
  }).sort({ 'times.start': 1 });
};

/**
 * Get routine statistics for a student
 */
routineSchema.statics.getStudentStats = async function(studentId) {
  const routines = await this.find({ student_id: studentId });

  return {
    total_routines: routines.length,
    active_routines: routines.filter(r => r.status === 'active').length,
    completed_routines: routines.filter(r => r.status === 'completed').length,
    total_study_hours: routines.reduce((sum, r) => sum + r.total_study_hours, 0),
    total_sessions: routines.reduce((sum, r) => sum + r.total_sessions, 0),
    average_progress: routines.length > 0
      ? Math.round(routines.reduce((sum, r) => sum + r.progress, 0) / routines.length)
      : 0,
  };
};

// -----------------------------------------------------------
// MIDDLEWARE (Hooks)
// -----------------------------------------------------------

// Update progress before saving
routineSchema.pre('save', function(next) {
  this.updated_at = new Date();
  this.calculateProgress();
  
  // Auto-complete if end date is passed
  if (this.isExpired() && this.status === 'active') {
    this.complete();
  }
  
  next();
});

// Update has_pdf flag when pdf_path changes
routineSchema.pre('save', function(next) {
  this.has_pdf = !!this.pdf_path;
  next();
});

// -----------------------------------------------------------
// VIRTUAL PROPERTIES
// -----------------------------------------------------------

// Get formatted date range
routineSchema.virtual('date_range').get(function() {
  const start = this.start_date.toLocaleDateString();
  const end = this.end_date.toLocaleDateString();
  return `${start} - ${end}`;
});

// Get formatted time range
routineSchema.virtual('time_range').get(function() {
  return `${this.times.start} - ${this.times.end}`;
});

// Get days remaining
routineSchema.virtual('days_remaining').get(function() {
  const remaining = Math.ceil((this.end_date - new Date()) / (1000 * 60 * 60 * 24));
  return Math.max(0, remaining);
});

// Enable virtuals in JSON
routineSchema.set('toJSON', { virtuals: true });
routineSchema.set('toObject', { virtuals: true });

// -----------------------------------------------------------
// MODEL EXPORT
// -----------------------------------------------------------
const Routine = mongoose.model('Routine', routineSchema);

export default Routine;