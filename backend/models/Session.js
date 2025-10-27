/**
 * FILE PATH: backend/models/Session.js
 * * Mongoose model for a study session, including student interactions and final analytics.
 */

import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

// -----------------------------------------------------------
// SUB-SCHEMA: Interaction
// Stores a single student event (e.g., webcam metric, highlight, page turn).
// -----------------------------------------------------------
const interactionSchema = new mongoose.Schema({
  type: {
    type: String,
    // ======================================================================
    // FIX: ADDED 'face_metric' TO THE LIST OF ALLOWED ENUM VALUES.
    // This will resolve the "Session validation failed" error from Mongoose.
    // ======================================================================
    enum: [
      'highlight', 'scroll', 'zoom', 'page_turn', 'webcam', 
      'break_start', 'break_end', 'face_metric'
    ],
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  // Allows any arbitrary data structure for the event payload
  data: mongoose.Schema.Types.Mixed, 
});


// -----------------------------------------------------------
// MAIN SCHEMA: Session
// -----------------------------------------------------------
const sessionSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: uuidv4,
  },
  
  // References
  room_id: {
    type: String,
    ref: 'Room',
  },
  // This is the ID of the specific PDF/Document being studied (from Routine or Room)
  document_id: { 
    type: String, 
    required: [true, 'Document ID is required'],
  },
  student_id: {
    type: String,
    ref: 'User',
    required: [true, 'Student ID is required'],
  },
  
  // Document Info
  // ⭐️ NEW FIELD: Used by StudySession.js frontend component to load the PDF
  document_path: { 
      type: String,
      required: true,
  },
  
  // Session Status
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
  duration_seconds: { // Calculated upon session end
    type: Number,
    default: 0,
  },
  
  // Data Storage
  interactions: [interactionSchema],

  // ⭐️ NEW FIELD: Stores final, aggregated numerical metrics (calculated by nlpService)
  metrics: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
  },
  
  // ⭐️ UPDATED FIELD: Reserved primarily for the AI-generated text summary
  ai_summary: {
    type: String,
    default: '',
  },

  // Metadata
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, {
  _id: false,
  timestamps: true,
});


// -----------------------------------------------------------
// SCHEMA METHODS
// -----------------------------------------------------------

/**
 * Method used by the interactions route to quickly push a new event.
 */
sessionSchema.methods.addInteraction = function(type, data) {
  // Ensure we use the full Interaction schema structure
  this.interactions.push({
    type,
    data,
    timestamp: data.timestamp || new Date(), // Use timestamp from data if available, or current time
  });
};

/**
 * Method to get time spent on each page, used by the analytics routes.
 * * NOTE: This relies on 'page_turn' events containing a 'time_spent' in its data payload.
 */
sessionSchema.methods.getPageTimeAnalytics = function() {
  const pageTime = {};
  
  const pageTurnEvents = this.interactions.filter(i => i.type === 'page_turn');

  pageTurnEvents.forEach(change => {
    // We log time_spent for the *previous* page when a new page is opened.
    const page = change.data.from; 
    const time = change.data.time_spent || 0;
    
    if (page) {
      pageTime[page] = (pageTime[page] || 0) + time;
    }
  });

  return pageTime;
};


const Session = mongoose.model('Session', sessionSchema);
export default Session;