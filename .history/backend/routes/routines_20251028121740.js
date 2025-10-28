// FILE PATH: backend/routes/routines.js
// ✅ ENHANCED: The main GET route now calculates and attaches performance analytics to each routine.

import express from 'express';
import Routine from '../models/Routine.js';
import Session from '../models/Session.js'; // Ensure the Session model is imported
import { authenticateToken, requireRole } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';

const router = express.Router();

// HELPER FUNCTION to calculate duration
const calculateDuration = (start, end) => {
  if (!start || !end) return 0;
  try {
    const [startHour, startMinute] = start.split(':').map(Number);
    const [endHour, endMinute] = end.split(':').map(Number);
    const startTotalMinutes = startHour * 60 + startMinute;
    const endTotalMinutes = endHour * 60 + endMinute;
    return Math.max(0, endTotalMinutes - startTotalMinutes);
  } catch (error) {
    console.error("Error calculating duration:", error);
    return 0;
  }
};

// MULTER CONFIGURATION (No changes)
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
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'), false);
  },
});

// -----------------------------------------------------------
// ROUTES
// -----------------------------------------------------------

/**
 * @route   GET /api/routines
 * @desc    Get all routines for the student, including performance analytics
 */
router.get('/', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routinesFromDB = await Routine.find({ student_id: req.user.id }).sort({ created_at: -1 }).lean();

    // --- ✅ NEW LOGIC TO ATTACH ANALYTICS ---
    const analyticsPromises = routinesFromDB.map(async (routine) => {
      // Find all completed sessions linked to this routine
      const sessions = await Session.find({ 
        document_id: routine._id, 
        student_id: req.user.id,
        is_active: false // Only consider completed sessions for stats
      }).lean();

      let totalMinutes = 0;
      let totalEngagementSum = 0;
      let engagementSessionCount = 0;

      sessions.forEach(session => {
        totalMinutes += (session.duration_seconds || 0) / 60;
        
        // Assuming final engagement score is stored in session.metrics.avgEngagement
        // This relies on your session-ending logic to save this value.
        if (session.metrics && typeof session.metrics.avgEngagement === 'number') {
          totalEngagementSum += session.metrics.avgEngagement;
          engagementSessionCount++;
        }
      });

      const avgEngagement = engagementSessionCount > 0 ? totalEngagementSum / engagementSessionCount : 0;
      
      const firstSubject = (routine.subjects && routine.subjects.length > 0) ? routine.subjects[0] : null;

      return {
        ...routine,
        subject: firstSubject?.name || 'Not specified',
        duration_minutes: calculateDuration(routine.times?.start, routine.times?.end),
        pdf_path: routine.pdf_path || firstSubject?.pdf_path || null,
        analytics: {
          totalMinutes: Math.round(totalMinutes),
          avgEngagement: Math.round(avgEngagement),
        }
      };
    });

    const transformedRoutines = await Promise.all(analyticsPromises);
    // --- ✅ END OF NEW LOGIC ---

    res.json({ 
      success: true, 
      count: transformedRoutines.length,
      routines: transformedRoutines
    });
  } catch (error) {
    console.error('Error fetching routines with analytics:', error);
    next(error);
  }
});


// ... (The rest of the file remains exactly the same. No other changes are needed)
// The routes for /active, /today, /stats, POST, PUT, DELETE etc. are all correct.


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