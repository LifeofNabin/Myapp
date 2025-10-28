// FILE PATH: backend/routes/routines.js
// Complete Routines Routes for Self-Study Management
// ✅ FIXED: Data transformation to correctly find and provide 'pdf_path' from both top-level and subject-level attachments.

import express from 'express';
import Routine from '../models/Routine.js'; // ✅ CRITICAL: Correct import
import Session from '../models/Session.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';

const router = express.Router();

// -----------------------------------------------------------
// HELPER FUNCTION
// -----------------------------------------------------------

/**
 * Calculates duration in minutes from start and end time strings (e.g., "09:00").
 * @param {string} start - The start time in "HH:MM" format.
 * @param {string} end - The end time in "HH:MM" format.
 * @returns {number} The duration in minutes.
 */
const calculateDuration = (start, end) => {
  if (!start || !end) return 0;
  try {
    const [startHour, startMinute] = start.split(':').map(Number);
    const [endHour, endMinute] = end.split(':').map(Number);
    const startTotalMinutes = startHour * 60 + startMinute;
    const endTotalMinutes = endHour * 60 + endMinute;
    const duration = endTotalMinutes - startTotalMinutes;
    return duration > 0 ? duration : 0;
  } catch (error) {
    console.error("Error calculating duration:", error);
    return 0;
  }
};


// -----------------------------------------------------------
// MULTER CONFIGURATION for PDF uploads
// -----------------------------------------------------------
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'uploads', 'pdfs', 'routines');
    await fs.mkdir(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}_${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
});

// -----------------------------------------------------------
// ROUTES
// -----------------------------------------------------------

/**
 * @route   GET /api/routines
 * @desc    Get all routines for the current student
 * @access  Private (Student)
 */
router.get('/', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const { status, type, active_only } = req.query;
    
    const query = { student_id: req.user.id };
    
    if (status) query.status = status;
    if (type) query.type = type;
    if (active_only === 'true') {
      query.is_active = true;
      query.status = 'active';
    }

    const routinesFromDB = await Routine.find(query)
      .sort({ created_at: -1 })
      .lean();

    // --- ✅ FIX STARTS HERE: Enhanced data transformation ---
    const transformedRoutines = routinesFromDB.map(routine => {
      // Simplify the complex 'subjects' array into a single 'subject' string
      const firstSubject = (routine.subjects && routine.subjects.length > 0)
        ? routine.subjects[0].name
        : 'Not specified';

      // Calculate duration from the 'times' object
      const duration = calculateDuration(routine.times?.start, routine.times?.end);

      // --- NEW LOGIC TO FIND PDF ---
      // Check for a top-level PDF first. If not found, check the first subject.
      let effective_pdf_path = routine.pdf_path || null;
      if (!effective_pdf_path && routine.subjects && routine.subjects.length > 0) {
        effective_pdf_path = routine.subjects[0].pdf_path || null;
      }
      // --- END NEW LOGIC ---

      return {
        ...routine, // Keep all original properties
        subject: firstSubject, // Add the simplified 'subject' field
        duration_minutes: duration, // Add the calculated 'duration_minutes' field
        pdf_path: effective_pdf_path // IMPORTANT: Overwrite with the path we found
      };
    });
    // --- ✅ FIX ENDS HERE ---

    res.json({ 
      success: true, 
      count: transformedRoutines.length,
      routines: transformedRoutines // Send the transformed data
    });
  } catch (error) {
    console.error('Error fetching routines:', error);
    next(error);
  }
});


/**
 * @route   GET /api/routines/active
 * @desc    Get all active routines
 * @access  Private (Student)
 */
router.get('/active', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routines = await Routine.getActiveRoutines(req.user.id);
    
    res.json({ 
      success: true,
      count: routines.length,
      routines 
    });
  } catch (error) {
    console.error('Error fetching active routines:', error);
    next(error);
  }
});

/**
 * @route   GET /api/routines/today
 * @desc    Get routines scheduled for today
 * @access  Private (Student)
 */
router.get('/today', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routines = await Routine.getTodayRoutines(req.user.id);
    
    res.json({ 
      success: true,
      count: routines.length,
      routines 
    });
  } catch (error) {
    console.error('Error fetching today\'s routines:', error);
    next(error);
  }
});

/**
 * @route   GET /api/routines/stats
 * @desc    Get routine statistics for student
 * @access  Private (Student)
 */
router.get('/stats', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const stats = await Routine.getStudentStats(req.user.id);
    
    res.json({ 
      success: true,
      stats 
    });
  } catch (error) {
    console.error('Error fetching routine stats:', error);
    next(error);
  }
});

/**
 * @route   GET /api/routines/:id
 * @desc    Get single routine by ID
 * @access  Private (Student)
 */
router.get('/:id', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    res.json({ 
      success: true,
      routine: routine.getSummary() 
    });
  } catch (error) {
    console.error('Error fetching routine:', error);
    next(error);
  }
});

/**
 * @route   POST /api/routines
 * @desc    Create new routine
 * @access  Private (Student)
 */
router.post('/', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const { 
      title, 
      description,
      type, 
      start_date, 
      end_date, 
      subjects, 
      times,
      days_of_week,
      reminder_enabled,
      reminder_time,
      notes
    } = req.body;

    // Validation
    if (!title || !start_date || !end_date || !times) {
      return res.status(400).json({ 
        success: false,
        message: 'Missing required fields: title, start_date, end_date, times' 
      });
    }

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ 
        success: false,
        message: 'At least one subject is required' 
      });
    }

    // Create routine
    const routine = await Routine.create({
      student_id: req.user.id,
      title,
      description,
      type: type || 'daily',
      start_date: new Date(start_date),
      end_date: new Date(end_date),
      subjects: subjects.map(s => ({
        name: s.name,
        target_hours: s.target_hours || 0,
        actual_hours: 0,
      })),
      times: {
        start: times.start,
        end: times.end,
      },
      days_of_week: days_of_week || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      reminder_enabled: reminder_enabled !== undefined ? reminder_enabled : true,
      reminder_time: reminder_time || times.start,
      notes,
    });

    res.status(201).json({ 
      success: true,
      message: 'Routine created successfully', 
      routine 
    });
  } catch (error) {
    console.error('Error creating routine:', error);
    next(error);
  }
});

/**
 * @route   PUT /api/routines/:id
 * @desc    Update routine
 * @access  Private (Student)
 */
router.put('/:id', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    // Update fields
    const allowedUpdates = [
      'title', 'description', 'type', 'end_date', 'times', 
      'days_of_week', 'reminder_enabled', 'reminder_time', 'notes', 'status'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        routine[field] = req.body[field];
      }
    });

    // Update subjects if provided
    if (req.body.subjects) {
      routine.subjects = req.body.subjects;
    }

    await routine.save();

    res.json({ 
      success: true,
      message: 'Routine updated successfully', 
      routine 
    });
  } catch (error) {
    console.error('Error updating routine:', error);
    next(error);
  }
});

/**
 * @route   DELETE /api/routines/:id
 * @desc    Delete routine
 * @access  Private (Student)
 */
router.delete('/:id', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOneAndDelete({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    // Delete associated PDF if exists
    if (routine.pdf_path) {
      try {
        await fs.unlink(routine.pdf_path);
      } catch (err) {
        console.log('PDF file not found or already deleted');
      }
    }

    res.json({ 
      success: true,
      message: 'Routine deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting routine:', error);
    next(error);
  }
});

/**
 * @route   POST /api/routines/:id/subjects
 * @desc    Add subject to routine
 * @access  Private (Student)
 */
router.post('/:id/subjects', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const { name, target_hours } = req.body;

    if (!name || target_hours === undefined) {
      return res.status(400).json({ 
        success: false,
        message: 'Subject name and target_hours are required' 
      });
    }

    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    routine.addSubject(name, target_hours);
    await routine.save();

    res.json({ 
      success: true,
      message: 'Subject added successfully', 
      routine 
    });
  } catch (error) {
    console.error('Error adding subject:', error);
    next(error);
  }
});

/**
 * @route   DELETE /api/routines/:id/subjects/:subjectName
 * @desc    Remove subject from routine
 * @access  Private (Student)
 */
router.delete('/:id/subjects/:subjectName', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    routine.removeSubject(req.params.subjectName);
    await routine.save();

    res.json({ 
      success: true,
      message: 'Subject removed successfully', 
      routine 
    });
  } catch (error) {
    console.error('Error removing subject:', error);
    next(error);
  }
});

/**
 * @route   POST /api/routines/:id/upload-pdf
 * @desc    Upload PDF for routine
 * @access  Private (Student)
 */
router.post('/:id/upload-pdf', 
  authenticateToken, 
  requireRole('student'),
  upload.single('pdf'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ 
          success: false,
          message: 'No PDF file uploaded' 
        });
      }

      const routine = await Routine.findOne({
        _id: req.params.id,
        student_id: req.user.id,
      });

      if (!routine) {
        // Delete uploaded file
        await fs.unlink(req.file.path);
        return res.status(404).json({ 
          success: false,
          message: 'Routine not found' 
        });
      }

      // Delete old PDF if exists
      if (routine.pdf_path) {
        try {
          await fs.unlink(routine.pdf_path);
        } catch (err) {
          console.log('Old PDF not found');
        }
      }

      // Update routine with new PDF
      routine.pdf_path = req.file.path;
      routine.pdf_name = req.file.originalname;
      routine.has_pdf = true;
      await routine.save();

      res.json({ 
        success: true,
        message: 'PDF uploaded successfully',
        pdf: {
          name: req.file.originalname,
          size: req.file.size,
          path: req.file.path,
        }
      });
    } catch (error) {
      // Delete uploaded file on error
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (err) {
          console.log('Error deleting file:', err);
        }
      }
      console.error('Error uploading PDF:', error);
      next(error);
    }
  }
);

/**
 * @route   GET /api/routines/:id/pdf
 * @desc    Get PDF for routine
 * @access  Private (Student)
 */
router.get('/:id/pdf', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    if (!routine.pdf_path) {
      return res.status(404).json({ 
        success: false,
        message: 'No PDF available for this routine' 
      });
    }

    res.sendFile(routine.pdf_path);
  } catch (error) {
    console.error('Error fetching PDF:', error);
    next(error);
  }
});

/**
 * @route   POST /api/routines/:id/complete
 * @desc    Mark routine as completed
 * @access  Private (Student)
 */
router.post('/:id/complete', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    routine.complete();
    await routine.save();

    res.json({ 
      success: true,
      message: 'Routine marked as completed',
      routine: routine.getSummary()
    });
  } catch (error) {
    console.error('Error completing routine:', error);
    next(error);
  }
});

/**
 * @route   POST /api/routines/:id/pause
 * @desc    Pause/resume routine
 * @access  Private (Student)
 */
router.post('/:id/pause', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routine = await Routine.findOne({
      _id: req.params.id,
      student_id: req.user.id,
    });

    if (!routine) {
      return res.status(404).json({ 
        success: false,
        message: 'Routine not found' 
      });
    }

    routine.status = routine.status === 'paused' ? 'active' : 'paused';
    routine.is_active = routine.status === 'active';
    await routine.save();

    res.json({ 
      success: true,
      message: `Routine ${routine.status}`,
      routine 
    });
  } catch (error) {
    console.error('Error pausing routine:', error);
    next(error);
  }
});
/**
 * @route   POST /api/routines/:id/upload-subject-pdf
 * @desc    Upload PDF for a specific subject in routine
 * @access  Private (Student)
 */
router.post('/:id/upload-subject-pdf', 
  authenticateToken, 
  requireRole('student'),
  upload.single('pdf'),
  async (req, res, next) => {
    try {
      const { subject_name } = req.body;
      
      if (!req.file) {
        return res.status(400).json({ 
          success: false,
          message: 'No PDF file uploaded' 
        });
      }

      if (!subject_name) {
        await fs.unlink(req.file.path);
        return res.status(400).json({ 
          success: false,
          message: 'Subject name is required' 
        });
      }

      const routine = await Routine.findOne({
        _id: req.params.id,
        student_id: req.user.id,
      });

      if (!routine) {
        await fs.unlink(req.file.path);
        return res.status(404).json({ 
          success: false,
          message: 'Routine not found' 
        });
      }

      // Find the subject and add PDF info
      const subject = routine.subjects.find(s => s.name === subject_name);
      if (!subject) {
        await fs.unlink(req.file.path);
        return res.status(404).json({ 
          success: false,
          message: 'Subject not found in routine' 
        });
      }

      // Delete old PDF if exists
      if (subject.pdf_path) {
        try {
          await fs.unlink(subject.pdf_path);
        } catch (err) {
          console.log('Old PDF not found');
        }
      }

      // Update subject with PDF info
      subject.pdf_path = req.file.path;
      subject.pdf_name = req.file.originalname;
      subject.has_pdf = true;
      
      await routine.save();

      res.json({ 
        success: true,
        message: `PDF uploaded for ${subject_name}`,
        pdf: {
          name: req.file.originalname,
          size: req.file.size,
          path: req.file.path,
        }
      });
    } catch (error) {
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (err) {
          console.log('Error deleting file:', err);
        }
      }
      console.error('Error uploading subject PDF:', error);
      next(error);
    }
  }
);
export default router;