/**
 * FILE PATH: backend/routes/sessions.js
 * * * Handles the lifecycle of student study sessions (Start, End, Fetch).
 */

import express from 'express';
import Session from '../models/Session.js'; 
import Room from '../models/Room.js';       
import Routine from '../models/Routine.js'; // ⭐️ NEW IMPORT: Needed for self-study documents
import { authenticateToken } from '../middleware/auth.js';
import { runPostSessionAnalysis } from '../services/aiService.js'; // ⭐️ ASSUMED SERVICE: For post-session processing
import { calculateFinalMetrics } from '../services/nlpService.js'; // ⭐️ ASSUMED SERVICE: For final metric calculation

const router = express.Router();

// -----------------------------------------------------------
// 1. POST /api/sessions/start
// Creates a new study session (handles both room and self-study).
// -----------------------------------------------------------
router.post('/start', authenticateToken, async (req, res, next) => {
    try {
        // Frontend sends: document_id, room_id (optional), student_id (redundant, but fine)
        const { document_id, room_id } = req.body;
        const student_id = req.user._id;

        if (!document_id) {
            return res.status(400).json({ message: 'Document ID is required to start a session.' });
        }

        // 1. Check for existing active session
        const existingSession = await Session.findOne({
            student_id,
            is_active: true,
        });

        if (existingSession) {
            console.log(`User ${student_id} already has active session ${existingSession._id}`);
            // Fetch the document path needed by the frontend
            const session = await Session.findById(existingSession._id).populate('room_id').exec();
            
            return res.status(200).json({ 
                session: {
                    ...session.toObject(),
                    document_path: session.document_path || session.room_id?.pdf_path,
                }, 
                message: 'Existing active session returned' 
            });
        }
        
        // 2. Determine document source and path (Room vs. Routine)
        let documentPath = null;
        let roomReference = room_id;

        if (room_id) {
            // Room session
            const room = await Room.findById(room_id);
            if (!room) return res.status(404).json({ message: 'Room not found' });
            documentPath = room.pdf_path;
        } else {
            // Self-Study session (Document ID must link to a Routine/Document model)
            const routine = await Routine.findOne({ documents: document_id }); 
            if (routine) {
                // Assuming routine documents store the path
                const doc = routine.documents.find(d => d._id.toString() === document_id);
                documentPath = doc?.path; 
            }
            if (!documentPath) {
                 // Fallback or error if document path isn't resolved
                 return res.status(404).json({ message: 'Document path could not be determined.' });
            }
        }
        
        // 3. Create the new session
        const newSession = new Session({
            student_id,
            room_id: roomReference,
            document_id,
            document_path: documentPath, 
            start_time: new Date(),
            is_active: true,
        });

        await newSession.save();
        
        console.log(`✅ New session created: ${newSession._id}. Document Path: ${documentPath}`);
        
        // Return the full session object including the document path
        res.status(201).json({ 
            session: {
                ...newSession.toObject(),
                document_path: documentPath,
            }
        });
    } catch (error) {
        console.error('❌ Error creating session:', error);
        next(error);
    }
});

// -----------------------------------------------------------
// 2. POST /api/sessions/:sessionId/end
// Marks a session as inactive, calculates final metrics, and triggers AI analysis.
// -----------------------------------------------------------
router.post('/:sessionId/end', authenticateToken, async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        const student_id = req.user._id;

        const session = await Session.findOne({
            _id: sessionId,
            student_id,
            is_active: true,
        });

        if (!session) {
            return res.status(404).json({ message: 'Active session not found or does not belong to user.' });
        }

        session.end_time = new Date();
        session.is_active = false;
        session.duration_seconds = Math.round((session.end_time.getTime() - session.start_time.getTime()) / 1000);

        // 1. Calculate Final Metrics (using raw interactions)
        console.log(`⏱️ Calculating final metrics for session ${sessionId}...`);
        const finalMetrics = await calculateFinalMetrics(session._id); // Service to process all interactions
        session.metrics = finalMetrics; // Save the final aggregated metrics

        await session.save();

        // 2. Trigger Post-Session Analysis (Non-blocking)
        console.log(`🧠 Triggering post-session AI analysis for session ${sessionId}...`);
        runPostSessionAnalysis(session._id)
            .then(() => console.log(`✅ AI analysis started for ${sessionId}`))
            .catch(err => console.error(`❌ Error triggering AI for ${sessionId}:`, err));

        console.log(`✅ Session ${sessionId} ended successfully.`);
        res.status(200).json({ 
            message: 'Session ended and analysis triggered.',
            session: session.toObject(),
        });

    } catch (error) {
        console.error('❌ Error ending session:', error);
        next(error);
    }
});

// -----------------------------------------------------------
// 3. GET /api/sessions/:sessionId
// Retrieves a specific session's details.
// -----------------------------------------------------------
router.get('/:sessionId', authenticateToken, async (req, res, next) => {
    try {
        const { sessionId } = req.params;
        
        // Find session and populate related models
        const session = await Session.findById(sessionId)
            .populate('student_id', 'username email')
            .populate('room_id', 'title')
            .exec();

        if (!session || (session.student_id._id.toString() !== req.user._id.toString())) {
            return res.status(404).json({ message: 'Session not found or unauthorized.' });
        }

        res.json({ session });
    } catch (error) {
        console.error('❌ Error fetching session:', error);
        next(error);
    }
});


// -----------------------------------------------------------
// 4. GET /api/sessions/active (Existing - minor update)
// Retrieves the current active session details for the user.
// -----------------------------------------------------------
router.get('/active', authenticateToken, async (req, res, next) => {
    try {
        const session = await Session.findOne({
            student_id: req.user._id,
            is_active: true,
        }).populate('room_id').exec();
        
        if (!session) {
            return res.status(404).json({ message: 'No active session found' });
        }
        
        // Ensure the document path is included
        const documentPath = session.document_path || session.room_id?.pdf_path;

        res.json({ 
            session: {
                ...session.toObject(),
                document_path: documentPath,
            }
        });
    } catch (error) {
        console.error('❌ Error fetching active session:', error);
        next(error);
    }
});


export default router;