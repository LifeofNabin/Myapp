const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const sessionSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: uuidv4,
  },
  room_id: {
    type: String,
    ref: 'Room',
  },
  routine_id: {
    type: String,
    ref: 'Routine',
  },
  student_id: {
    type: String,
    ref: 'User',
    required: [true, 'Student ID is required'],
  },
  subject_name: {
    type: String, // For self-study routines
  },
  personal_pdfs: [{
    path: String,
    name: String,
    uploaded_at: {
      type: Date,
      default: Date.now,
    },
  }],
  is_active: {
    type: Boolean,
    default: true,
  },
  start_time: {
    type: Date,
    default: Date.now,
  },
  end_time: {
    type: Date,
  },
  interactions: [{
    type: {
      type: String,
      enum: ['highlight', 'scroll', 'zoom', 'page_change', 'webcam'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    data: mongoose.Schema.Types.Mixed,
    // For highlights: { words: [], page: number }
    // For page_change: { from: number, to: number, time_spent: number }
    // For webcam: { presence: boolean, posture: string, blink_rate: number, objects: [], noise: string }
  }],
  summary: {
    total_duration: Number, // in minutes
    pages_visited: [Number],
    total_highlights: Number,
    total_scrolls: Number,
    total_zoom_changes: Number,
    presence_percentage: Number,
    avg_blink_rate: Number,
    ai_summary: String,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, {
  _id: false,
  timestamps: true,
});

// Method to add interaction
sessionSchema.methods.addInteraction = function(type, data) {
  this.interactions.push({
    type,
    data,
    timestamp: new Date(),
  });
};

// Method to calculate summary
sessionSchema.methods.calculateSummary = function() {
  const duration = this.end_time 
    ? (this.end_time - this.start_time) / (1000 * 60) 
    : 0;

  const highlights = this.interactions.filter(i => i.type === 'highlight');
  const pageChanges = this.interactions.filter(i => i.type === 'page_change');
  const webcamData = this.interactions.filter(i => i.type === 'webcam');

  const pagesVisited = [...new Set(pageChanges.map(p => p.data.to))];
  
  const presenceData = webcamData.map(w => w.data.presence ? 1 : 0);
  const presencePercentage = presenceData.length > 0 
    ? (presenceData.reduce((a, b) => a + b, 0) / presenceData.length) * 100 
    : 0;

  const blinkRates = webcamData
    .filter(w => w.data.blink_rate)
    .map(w => w.data.blink_rate);
  const avgBlinkRate = blinkRates.length > 0 
    ? blinkRates.reduce((a, b) => a + b, 0) / blinkRates.length 
    : 0;

  this.summary = {
    total_duration: Math.round(duration),
    pages_visited: pagesVisited,
    total_highlights: highlights.length,
    total_scrolls: this.interactions.filter(i => i.type === 'scroll').length,
    total_zoom_changes: this.interactions.filter(i => i.type === 'zoom').length,
    presence_percentage: Math.round(presencePercentage),
    avg_blink_rate: Math.round(avgBlinkRate),
  };

  return this.summary;
};

// Method to get page time analytics
sessionSchema.methods.getPageTimeAnalytics = function() {
  const pageChanges = this.interactions.filter(i => i.type === 'page_change');
  const pageTime = {};

  pageChanges.forEach(change => {
    const page = change.data.to;
    const time = change.data.time_spent || 0;
    pageTime[page] = (pageTime[page] || 0) + time;
  });

  return pageTime;
};

module.exports = mongoose.model('Session', sessionSchema);