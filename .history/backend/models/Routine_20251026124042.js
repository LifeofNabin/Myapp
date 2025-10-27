// backend/models/Routine.js

const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  target_hours: { type: Number, required: true, min: 0.5, max: 24 },
  actual_hours: { type: Number, default: 0, min: 0 },
  progress_percentage: { type: Number, default: 0, min: 0, max: 100 }
}, { _id: false });

const studyTimeSchema = new mongoose.Schema({
  start: { type: String, required: true, match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/ },
  end: { type: String, required: true, match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/ }
}, { _id: false });

const dailyTargetSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  subjects: [{ type: String }],
  completed: { type: Boolean, default: false },
  hours_completed: { type: Number, default: 0 }
}, { _id: false });

const routineSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  
  title: { type: String, required: true, trim: true, maxlength: 100 },
  routine_type: { type: String, enum: ['weekly', 'monthly'], required: true },
  
  start_date: { type: Date, required: true },
  end_date: { type: Date, required: true },
  
  subjects: {
    type: [subjectSchema],
    validate: [(val) => val.length > 0 && val.length <= 10, 'Must have 1-10 subjects']
  },
  
  study_times: studyTimeSchema,
  
  daily_targets: [dailyTargetSchema],
  
  status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active', index: true },
  
  total_target_hours: { type: Number, default: 0 },
  total_actual_hours: { type: Number, default: 0 },
  overall_progress: { type: Number, default: 0, min: 0, max: 100 },
  
  ai_recommendations: [{
    message: String,
    generated_at: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

routineSchema.index({ student_id: 1, status: 1, start_date: -1 });

routineSchema.pre('save', function(next) {
  if (this.end_date <= this.start_date) {
    next(new Error('End date must be after start date'));
  }
  
  const daysDiff = Math.ceil((this.end_date - this.start_date) / (1000 * 60 * 60 * 24));
  if (this.routine_type === 'weekly' && daysDiff > 7) {
    next(new Error('Weekly routine cannot exceed 7 days'));
  }
  if (this.routine_type === 'monthly' && daysDiff > 31) {
    next(new Error('Monthly routine cannot exceed 31 days'));
  }
  
  next();
});

routineSchema.methods.updateProgress = function() {
  this.total_target_hours = this.subjects.reduce((sum, s) => sum + s.target_hours, 0);
  this.total_actual_hours = this.subjects.reduce((sum, s) => sum + s.actual_hours, 0);
  
  this.subjects.forEach(subject => {
    subject.progress_percentage = Math.min(100, Math.round((subject.actual_hours / subject.target_hours) * 100));
  });
  
  this.overall_progress = this.total_target_hours > 0
    ? Math.min(100, Math.round((this.total_actual_hours / this.total_target_hours) * 100))
    : 0;
};

routineSchema.methods.addStudyHours = function(subjectName, hours) {
  const subject = this.subjects.find(s => s.name === subjectName);
  if (subject) {
    subject.actual_hours += hours;
    this.updateProgress();
  }
};

routineSchema.methods.markDailyTarget = function(date, completed = true) {
  const target = this.daily_targets.find(t => 
    t.date.toDateString() === new Date(date).toDateString()
  );
  if (target) {
    target.completed = completed;
  }
};

routineSchema.methods.isActive = function() {
  const now = new Date();
  return this.status === 'active' && now >= this.start_date && now <= this.end_date;
};

routineSchema.methods.addRecommendation = function(message) {
  this.ai_recommendations.push({ message });
  if (this.ai_recommendations.length > 10) {
    this.ai_recommendations = this.ai_recommendations.slice(-10);
  }
};

module.exports = mongoose.model('Routine', routineSchema);