// backend/routes/sessions.js

import express from 'express';
import Session from '../models/Session.js'; // Assuming your model path is correct
import Room from '../models/Room.js';       // Needed to get PDF path
import { authenticateToken } from '../middleware/auth.js'; // Assuming your auth middleware path is correct

const router = express.Router();

// ------------------------------
// POST /api/sessions
// Creates a new study session.
// ------------------------------
router.post('/', authenticateToken, async (req, res, next) => {
    try {
        const { roomId } = req.body;
        const userId = req.user._id;

        // 1. Check if the user already has an active session
        const existingSession = await Session.findOne({
            student_id: userId,
            is_active: true,
        });

        if (existingSession) {
            // If an active session exists, return it instead of creating a new one
            console.log(`User ${userId} already has active session ${existingSession._id}`);
            return res.status(200).json({ sessionId: existingSession._id, message: 'Existing active session returned' });
        }

        // 2. Get Room details to link PDF
        const room = await Room.findById(roomId);
        if (!room) {
            return res.status(404).json({ message: 'Room not found' });
        }

        // 3. Create the new session
        const session = new Session({
            student_id: userId,
            room_id: roomId,
            // Assuming the PDF URL/path is stored in the Room model
            pdfUrl: room.pdf_path || null, 
            start_time: new Date(),
            is_active: true,
        });

        await session.save();
        
        console.log(`✅ New session created: ${session._id} for room ${roomId}`);
        res.status(201).json({ sessionId: session._id });
    } catch (error) {
        console.error('❌ Error creating session:', error);
        next(error);
    }
});

// ------------------------------
// GET /api/sessions/active
// Retrieves the ID of the current active session for the user.
// ------------------------------
router.get('/active', authenticateToken, async (req, res, next) => {
    try {
        const session = await Session.findOne({
            student_id: req.user._id,
            is_active: true,
        });
        
        if (!session) {
            // Return 404 if no active session is found (this is expected behavior when not studying)
            return res.status(404).json({ message: 'No active session found' });
        }

        // This response is used by getOverallAnalytics (Option 1)
        res.json({ sessionId: session._id });
    } catch (error) {
        console.error('❌ Error fetching active session:', error);
        next(error);
    }
});


// Note: You will need a way to mark a session as inactive (POST /sessions/:sessionId/end) 
// which is usually handled by the frontend upon leaving the PDF view or calling a logout function.

export default router;