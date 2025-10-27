import express from 'express';
import Routine from '../models/Routine.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Get all routines
router.get('/', authenticateToken, async (req, res) => {
  try {
    const routines = await Routine.find({ student: req.user.id });
    res.json(routines);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create routine
router.post('/', authenticateToken, async (req, res) => {
  try {
    const routine = await Routine.create({
      ...req.body,
      student: req.user.id
    });
    res.status(201).json(routine);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update routine
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    
    if (!routine) {
      return res.status(404).json({ message: 'Routine not found' });
    }

    if (routine.student.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    Object.assign(routine, req.body);
    await routine.save();

    res.json(routine);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete routine
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    
    if (!routine) {
      return res.status(404).json({ message: 'Routine not found' });
    }

    if (routine.student.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Routine.findByIdAndDelete(req.params.id);
    res.json({ message: 'Routine deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;