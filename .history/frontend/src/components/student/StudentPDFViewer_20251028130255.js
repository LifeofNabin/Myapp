// FILE: frontend/src/components/student/StudentDashboard.js
// ✅ FIXED: Simplified routine flow with direct PDF attachment and session start

// ADD THIS IMPORT at the top:
import { Upload, Paperclip } from 'lucide-react'; // Add these icons

// REPLACE the "My Daily Routines" section in your StudentDashboard.js
// Find the section that starts with: <div className="bg-white rounded-xl shadow-md p-6 mb-8">
// And has the header "My Daily Routines"

// Replace with this:

<div className="bg-white rounded-xl shadow-md p-6 mb-8">
  <div className="flex items-center justify-between mb-6">
    <h2 className="text-2xl font-bold text-gray-800 flex items-center">
      <Clock className="h-6 w-6 mr-2 text-green-600" />
      My Daily Routines
    </h2>
    <button
      onClick={() => setShowStudyPlan(true)}
      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm"
    >
      Add Routine
    </button>
  </div>
  {routines.length === 0 ? (
    <div className="text-center py-12">
      <Clock className="h-16 w-16 text-gray-300 mx-auto mb-4" />
      <p className="text-gray-500 mb-4">No routines created yet</p>
      <button
        onClick={() => setShowStudyPlan(true)}
        className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg transition-colors"
      >
        Create Routine
      </button>
    </div>
  ) : (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {routines.map((routine) => (
        <div
          key={routine._id}
          className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 border border-green-200 hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-800 mb-1">{routine.title}</h3>
              <p className="text-xs text-gray-600">{routine.type} routine</p>
            </div>
            <div className="flex space-x-1">
              <button
                onClick={() => setShowStudyPlan(true)}
                className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                title="Edit routine"
              >
                <Edit className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Subjects */}
          <div className="mb-3 space-y-2">
            {(routine.subjects || []).map((subject, idx) => (
              <div key={idx} className="bg-white rounded-lg p-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-gray-700">{subject.name}</span>
                  <span className="text-xs text-gray-500">
                    {subject.actual_hours || 0}/{subject.target_hours || 0}h
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div
                    className="bg-green-600 h-1.5 rounded-full transition-all"
                    style={{
                      width: `${Math.min(((subject.actual_hours || 0) / (subject.target_hours || 1)) * 100, 100)}%`
                    }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          {/* PDF Status */}
          <div className="mb-3">
            {routine.has_pdf ? (
              <div className="flex items-center text-xs text-green-700 bg-green-50 px-2 py-1 rounded">
                <Paperclip className="h-3 w-3 mr-1" />
                PDF Attached
              </div>
            ) : (
              <label className="flex items-center text-xs text-gray-500 bg-yellow-50 px-2 py-1 rounded cursor-pointer hover:bg-yellow-100 transition-colors">
                <Upload className="h-3 w-3 mr-1" />
                Attach Study Material
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleRoutinePDFUpload(routine._id, e.target.files[0])}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Schedule */}
          <div className="text-xs text-gray-600 mb-3">
            <div className="flex items-center">
              <Clock className="h-3 w-3 mr-1" />
              {routine.times?.start || '09:00'} - {routine.times?.end || '17:00'}
            </div>
            {routine.days_of_week && routine.days_of_week.length > 0 && (
              <div className="mt-1 text-xs text-gray-500">
                {routine.days_of_week.slice(0, 3).map(d => d.substring(0, 3)).join(', ')}
                {routine.days_of_week.length > 3 && ` +${routine.days_of_week.length - 3} more`}
              </div>
            )}
          </div>

          {/* Start Button */}
          <button
            onClick={() => handleStartRoutineSession(routine)}
            className="w-full bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg text-sm flex items-center justify-center transition-colors"
          >
            <PlayCircle className="h-4 w-4 mr-1" />
            Start Session
          </button>
        </div>
      ))}
    </div>
  )}
</div>


// ============================================================================
// ADD THESE NEW FUNCTIONS to your StudentDashboard.js component:
// ============================================================================

// ✅ NEW: Handle PDF upload for routine
const handleRoutinePDFUpload = async (routineId, file) => {
  if (!file || file.type !== 'application/pdf') {
    alert('Please select a valid PDF file');
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    alert('PDF file must be less than 10MB');
    return;
  }

  try {
    const formData = new FormData();
    formData.append('pdf', file);
    
    console.log('📤 Uploading PDF for routine:', routineId);
    await routinesAPI.uploadPDF(routineId, formData);
    console.log('✅ PDF uploaded successfully');
    
    // Refresh routines to show updated status
    await fetchRoutines();
    alert('PDF uploaded successfully!');
  } catch (error) {
    console.error('❌ Error uploading PDF:', error);
    alert('Failed to upload PDF. Please try again.');
  }
};

// ✅ FIXED: Start routine session - simplified to go directly to study
const handleStartRoutineSession = async (routine) => {
  // End any resumable session first
  if (resumableSession?.sessionId) {
    try {
      await sessionsAPI.endSession(resumableSession.sessionId);
      console.log('🗑️ Ended previous session');
      setResumableSession(null);
    } catch (error) {
      console.error('Error ending previous session:', error);
    }
  }

  // Check if routine has at least one subject
  if (!routine.subjects || routine.subjects.length === 0) {
    alert('This routine has no subjects. Please edit the routine to add subjects.');
    return;
  }

  // Get the first subject (or you can let user select)
  const firstSubject = routine.subjects[0];

  try {
    console.log('🚀 Starting routine session:', routine._id);
    
    // Create session with routine
    const sessionData = {
      document_id: routine._id,
      document_path: routine.pdf_path || `/uploads/pdfs/routines/${routine._id}.pdf`
    };

    const response = await sessionsAPI.createSession(sessionData);
    
    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to create session');
    }

    const session = response.data.session;
    console.log('✅ Session created:', session._id);

    // Set active session to open study view
    setActiveSession({
      type: 'self-study',
      routine: routine,
      subject: firstSubject.name,
      sessionId: session._id,
      session: session,
      documentPath: routine.pdf_path || sessionData.document_path
    });
  } catch (error) {
    console.error('❌ Error starting routine session:', error);
    const errorMsg = error.response?.data?.message || error.message || 'Unknown error';
    alert(`Failed to start session: ${errorMsg}`);
  }
};


// ============================================================================
// ALSO UPDATE your handleStartSelfStudy function (if you still have one):
// ============================================================================

const handleStartSelfStudy = async (routine, subject) => {
  // End resumable session first
  if (resumableSession?.sessionId) {
    try {
      await sessionsAPI.endSession(resumableSession.sessionId);
      setResumableSession(null);
    } catch (error) {
      console.error('Error ending previous session:', error);
    }
  }

  try {
    console.log('🚀 Starting self-study session for routine:', routine._id);
    
    const documentPath = routine.pdf_path || `/uploads/pdfs/routines/${routine._id}.pdf`;
    
    const sessionData = {
      document_id: routine._id,
      document_path: documentPath
    };

    const response = await sessionsAPI.createSession(sessionData);
    
    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to create session');
    }

    const session = response.data.session;
    
    setActiveSession({
      type: 'self-study',
      routine: routine,
      subject: typeof subject === 'string' ? subject : subject.name,
      sessionId: session._id,
      session: session,
      documentPath: documentPath
    });
  } catch (error) {
    console.error('❌ Error starting self-study session:', error);
    alert(`Failed to start session: ${error.response?.data?.message || error.message}`);
  }
};