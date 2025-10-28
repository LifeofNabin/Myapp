// FILE PATH: backend/routes/routines.js
// ✅ UPDATED: Added a new route for subject-specific PDF uploads.

import express from 'express';
import Routine from '../models/Routine.js';
import Session from '../models/Session.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';

const router = express.Router();

// -----------------------------------------------------------
// MULTER CONFIGURATION for PDF uploads
// -----------------------------------------------------------
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    // Standardized upload path
    const uploadPath = path.resolve(process.cwd(), 'uploads', 'pdfs');
    await fs.mkdir(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    const uniqueName = `${file.fieldname}-${uniqueSuffix}${extension}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
});


// =======================================================================
// ✅ NEW ROUTE: UPLOAD PDF FOR A SPECIFIC SUBJECT
// =======================================================================
/**
 * @route   POST /api/routines/:id/upload-subject-pdf
 * @desc    Upload a PDF for a specific subject within a routine
 * @access  Private (Student)
 */
router.post(
  '/:id/upload-subject-pdf',
  authenticateToken,
  requireRole('student'),
  upload.single('pdf'), // Multer middleware to process the 'pdf' file
  async (req, res, next) => {
    try {
      const { id: routineId } = req.params;
      const { subject_name } = req.body;

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No PDF file was uploaded.' });
      }
      if (!subject_name) {
        // If no subject name is provided, clean up the uploaded file
        await fs.unlink(req.file.path);
        return res.status(400).json({ success: false, message: 'Subject name is required.' });
      }

      const routine = await Routine.findOne({
        _id: routineId,
        student_id: req.user.id,
      });

      if (!routine) {
        // If routine isn't found, clean up the uploaded file
        await fs.unlink(req.file.path);
        return res.status(404).json({ success: false, message: 'Routine not found.' });
      }

      const subject = routine.subjects.find(s => s.name === subject_name);

      if (!subject) {
        // If subject isn't found, clean up the uploaded file
        await fs.unlink(req.file.path);
        return res.status(404).json({ success: false, message: 'Subject not found in this routine.' });
      }

      // If the subject already has a PDF, delete the old one
      if (subject.pdf_path) {
        try {
          // Use path.resolve for safety
          const oldPath = path.resolve(process.cwd(), subject.pdf_path);
          await fs.unlink(oldPath);
          console.log(`Deleted old PDF: ${oldPath}`);
        } catch (err) {
          console.error(`Could not delete old PDF, it may not exist: ${err.message}`);
        }
      }

      // Update subject with new PDF info
      subject.pdf_path = `/uploads/pdfs/${req.file.filename}`; // Create a URL-friendly path
      subject.has_pdf = true;

      await routine.save();

      res.status(200).json({
        success: true,
        message: `PDF successfully uploaded for subject: ${subject_name}`,
        routine,
      });
    } catch (error) {
      // If any error occurs after file is uploaded, make sure to delete it
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (unlinkError) {
          console.error('Failed to clean up uploaded file after an error:', unlinkError);
        }
      }
      console.error('Error in subject PDF upload route:', error);
      next(error);
    }
  }
);


// -----------------------------------------------------------
// EXISTING ROUTES (Unchanged)
// -----------------------------------------------------------

/**
 * @route   GET /api/routines
 * @desc    Get all routines for the current student
 * @access  Private (Student)
 */
router.get('/', authenticateToken, requireRole('student'), async (req, res, next) => {
  try {
    const routines = await Routine.find({ student_id: req.user.id })
      .sort({ created_at: -1 })
      .lean();
    res.json({ success: true, count: routines.length, routines });
  } catch (error) {
    console.error('Error fetching routines:', error);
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
            return res.status(404).json({ success: false, message: 'Routine not found' });
        }
        res.json({ success: true, routine });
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
    const { title, subjects, totalDuration } = req.body;

    if (!title || !subjects || !Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ message: 'Title and at least one subject are required.' });
    }

    const newRoutine = new Routine({
      student_id: req.user.id,
      title,
      subjects: subjects.map(s => ({ name: s.name, duration: s.duration })),
      totalDuration
    });

    const savedRoutine = await newRoutine.save();
    res.status(201).json({ success: true, routine: savedRoutine });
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
    const routine = await Routine.findOneAndUpdate(
      { _id: req.params.id, student_id: req.user.id },
      req.body,
      { new: true, runValidators: true }
    );

    if (!routine) {
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }
    res.json({ success: true, message: 'Routine updated successfully', routine });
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
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }
    
    // Clean up all associated PDFs (both routine-level and subject-level)
    const filesToDelete = [];
    if (routine.pdf_path) {
        filesToDelete.push(routine.pdf_path);
    }
    routine.subjects.forEach(subject => {
        if (subject.pdf_path) {
            filesToDelete.push(subject.pdf_path);
        }
    });

    for (const filePath of filesToDelete) {
        try {
            await fs.unlink(filePath);
        } catch (err) {
            console.log(`File not found or already deleted: ${filePath}`);
        }
    }

    res.json({ success: true, message: 'Routine and associated files deleted successfully' });
  } catch (error) {
    console.error('Error deleting routine:', error);
    next(error);
  }
});


// ... (Keep all other existing routes for subjects, completion, etc., if they exist)


export default router;