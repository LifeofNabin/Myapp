// ============================================
// FILE: /Users/nabin/Desktop/Myapp/frontend/src/components/teacher/RoomCreation.js
// PURPOSE: FINAL ENHANCED version with Start/End Date, Custom Duration, PDF, backend-generated Room Code, AND Custom Subject Input
// ============================================
import React, { useState } from 'react';
import { X, BookOpen, Clock, FileText, Plus, Sparkles, Calendar, CheckCircle, Copy } from 'lucide-react';

// Mock API for demonstration - replace with your actual API
const mockRoomsAPI = {
  create: async (formData) => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Simulate successful response with generated room code
    return {
      data: {
        room: {
          id: Math.random().toString(36).substring(2, 8).toUpperCase(),
          subject: formData.get('subject'),
          title: formData.get('title'),
          expected_duration: formData.get('expected_duration'),
          description: formData.get('description'),
          startDate: formData.get('startDate'),
          endDate: formData.get('endDate'),
          created_at: new Date().toISOString()
        }
      }
    };
  }
};

const RoomCreation = ({ onClose, onRoomCreated }) => {
  const [formData, setFormData] = useState({
    subject: '',
    title: '',
    expected_duration: 60,
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });
  const [attachedFile, setAttachedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isCustomDuration, setIsCustomDuration] = useState(false);
  const [isCustomSubject, setIsCustomSubject] = useState(false);
  const [createdRoom, setCreatedRoom] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const subjects = [
    { value: 'Mathematics', emoji: '📐', color: '#3b82f6' },
    { value: 'Science', emoji: '🔬', color: '#10b981' },
    { value: 'English', emoji: '📚', color: '#8b5cf6' },
    { value: 'History', emoji: '🏛️', color: '#f59e0b' },
    { value: 'Geography', emoji: '🌍', color: '#06b6d4' },
    { value: 'Physics', emoji: '⚡', color: '#6366f1' },
    { value: 'Chemistry', emoji: '🧪', color: '#ec4899' },
    { value: 'Biology', emoji: '🧬', color: '#14b8a6' },
    { value: 'Computer Science', emoji: '💻', color: '#0ea5e9' },
    { value: 'Arts', emoji: '🎨', color: '#f43f5e' },
    { value: 'Music', emoji: '🎵', color: '#a855f7' },
    { value: 'Physical Education', emoji: '⚽', color: '#84cc16' },
  ];

  const durations = [
    { value: 30, label: '30 minutes', desc: 'Quick session' },
    { value: 45, label: '45 minutes', desc: 'Standard class' },
    { value: 60, label: '1 hour', desc: 'Full session' },
    { value: 90, label: '1.5 hours', desc: 'Extended' },
    { value: 120, label: '2 hours', desc: 'Workshop' },
    { value: 180, label: '3 hours', desc: 'Deep dive' },
  ];

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const generateRoomTitle = () => {
    if (!formData.subject) {
      setError('Please select a subject first');
      return;
    }
    const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const titles = [
      `${formData.subject} Study Session - ${date}`,
      `${formData.subject} Class - ${date}`,
      `${formData.subject} Workshop`,
      `Introduction to ${formData.subject}`,
      `${formData.subject} Revision Session`,
      `Advanced ${formData.subject}`,
    ];
    const randomTitle = titles[Math.floor(Math.random() * titles.length)];
    handleChange('title', randomTitle);
  };

  const copyRoomCode = async () => {
    if (createdRoom?.id) {
      try {
        await navigator.clipboard.writeText(createdRoom.id);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      } catch (err) {
        console.error('Failed to copy:', err);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Enhanced validation
    if (!formData.subject || !formData.title || !formData.startDate || !formData.endDate) {
      setError('Please fill in all required fields (Subject, Title, Start Date, End Date).');
      return;
    }
    
    if (!formData.expected_duration || formData.expected_duration < 10) {
      setError('Expected duration must be at least 10 minutes.');
      return;
    }

    // Date validations
    const today = new Date().toISOString().split('T')[0];
    if (formData.startDate < today) {
      setError('Start date cannot be in the past.');
      return;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      setError('End date cannot be before start date.');
      return;
    }

    // File validation
    if (attachedFile && attachedFile.type !== 'application/pdf') {
      setError('Only PDF files are allowed.');
      return;
    }

    if (attachedFile && attachedFile.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB.');
      return;
    }
    
    setLoading(true);
    setError('');

    const data = new FormData();
    
    Object.keys(formData).forEach(key => {
      const value = key === 'expected_duration' ? String(formData[key]) : formData[key];
      data.append(key, value);
    });
    
    if (attachedFile) {
      data.append('attachment', attachedFile);
    }

    try {
      // Replace mockRoomsAPI with your actual roomsAPI
      const response = await mockRoomsAPI.create(data);
      const room = response.data.room;
      setCreatedRoom(room);
      
      // Notify parent component
      if (onRoomCreated) {
        onRoomCreated(room);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create room. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (createdRoom) {
      // Room was created successfully, notify parent and close
      onClose();
    } else {
      // No room created, just close
      onClose();
    }
  };

  const selectedSubject = subjects.find(s => s.value === formData.subject);

  // Success modal after room creation
  if (createdRoom) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
          <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white p-6 rounded-t-2xl">
            <div className="flex items-center justify-center mb-4">
              <div className="bg-white bg-opacity-20 p-3 rounded-full">
                <CheckCircle className="w-8 h-8" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-center">Room Created Successfully!</h2>
          </div>

          <div className="p-6 space-y-4">
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-5">
              <div className="text-center mb-4">
                <p className="text-sm text-gray-600 mb-2">Share this Room Code with your students:</p>
                <div className="flex items-center justify-center gap-2">
                  <div className="bg-white px-6 py-3 rounded-lg border-2 border-blue-300">
                    <span className="text-3xl font-bold text-blue-600 tracking-wider">
                      {createdRoom.id}
                    </span>
                  </div>
                  <button
                    onClick={copyRoomCode}
                    className="p-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all"
                    title="Copy room code"
                  >
                    {copySuccess ? <CheckCircle className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
                {copySuccess && (
                  <p className="text-xs text-green-600 mt-2">✓ Copied to clipboard!</p>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Title:</span>
                  <span className="font-semibold text-gray-800">{createdRoom.title}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Subject:</span>
                  <span className="font-semibold text-gray-800">{createdRoom.subject}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Duration:</span>
                  <span className="font-semibold text-gray-800">{createdRoom.expected_duration} min</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Period:</span>
                  <span className="font-semibold text-gray-800">
                    {createdRoom.startDate} to {createdRoom.endDate}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleClose}
              className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main creation form
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-2xl z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white bg-opacity-20 p-2 rounded-lg">
                <Plus className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Create Study Room</h2>
                <p className="text-blue-100 text-sm mt-1">Set up a new learning space for your students</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-all"
              disabled={loading}
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm flex items-start gap-2">
              <span className="text-red-500 mt-0.5">⚠</span>
              <span>{error}</span>
            </div>
          )}

          {/* Subject Selection */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <BookOpen className="w-5 h-5 text-blue-600" />
              Select Subject <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {subjects.map((subject) => (
                <button
                  key={subject.value}
                  type="button"
                  onClick={() => {
                    handleChange('subject', subject.value);
                    setIsCustomSubject(false);
                  }}
                  className={`p-4 rounded-xl border-2 transition-all text-center hover:scale-105 ${
                    formData.subject === subject.value && !isCustomSubject
                      ? 'border-blue-500 bg-blue-50 shadow-md'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="text-3xl mb-2">{subject.emoji}</div>
                  <div className="text-sm font-medium text-gray-700">{subject.value}</div>
                </button>
              ))}
              
              <button
                type="button"
                onClick={() => {
                  setIsCustomSubject(true);
                  handleChange('subject', '');
                }}
                className={`p-4 rounded-xl border-2 transition-all text-center hover:scale-105 ${
                  isCustomSubject
                    ? 'border-indigo-500 bg-indigo-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="text-3xl mb-2">✏️</div>
                <div className="text-sm font-medium text-gray-700">Custom</div>
              </button>
            </div>
            
            {isCustomSubject && (
              <input
                type="text"
                value={formData.subject}
                onChange={(e) => handleChange('subject', e.target.value)}
                placeholder="Enter your subject, e.g., Applied Quantum Physics"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none transition-colors"
                required
              />
            )}
          </div>

          {/* Room Title */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <FileText className="w-5 h-5 text-purple-600" />
              Room Title <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder="e.g., Mathematics Study Session"
                className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                required
              />
              <button
                type="button"
                onClick={generateRoomTitle}
                className="px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:shadow-lg transition-all flex items-center gap-2 whitespace-nowrap"
                title="Generate random title"
              >
                <Sparkles className="w-4 h-4" />
                Generate
              </button>
            </div>
          </div>

          {/* Session Dates */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <Calendar className="w-5 h-5 text-indigo-600" />
              Session Dates <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => handleChange('startDate', e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => handleChange('endDate', e.target.value)}
                  min={formData.startDate}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                  required
                />
              </div>
            </div>
          </div>
          
          {/* Duration */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <Clock className="w-5 h-5 text-green-600" />
              Expected Duration <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {durations.map((duration) => (
                <button
                  key={duration.value}
                  type="button"
                  onClick={() => {
                    handleChange('expected_duration', duration.value);
                    setIsCustomDuration(false);
                  }}
                  className={`p-4 rounded-xl border-2 transition-all text-left hover:scale-105 ${
                    formData.expected_duration === duration.value && !isCustomDuration
                      ? 'border-green-500 bg-green-50 shadow-md'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="font-semibold text-gray-800">{duration.label}</div>
                  <div className="text-sm text-gray-500">{duration.desc}</div>
                </button>
              ))}
              
              <button
                type="button"
                onClick={() => {
                  setIsCustomDuration(true);
                  if (!formData.expected_duration || formData.expected_duration <= 0 || !isCustomDuration) {
                    handleChange('expected_duration', 60);
                  }
                }}
                className={`p-4 rounded-xl border-2 transition-all text-left hover:scale-105 ${
                  isCustomDuration
                    ? 'border-indigo-500 bg-indigo-50 shadow-md'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="font-semibold text-gray-800">Custom</div>
                <div className="text-sm text-gray-500">Enter minutes</div>
              </button>
            </div>
            
            {isCustomDuration && (
              <div className="mt-3">
                <input
                  type="number"
                  min="10"
                  value={formData.expected_duration === null || isNaN(formData.expected_duration) ? '' : formData.expected_duration}
                  onChange={(e) => {
                    const value = parseInt(e.target.value);
                    handleChange('expected_duration', isNaN(value) ? '' : value);
                  }}
                  placeholder="e.g., 75"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-indigo-500 focus:outline-none transition-colors"
                  required
                />
              </div>
            )}
          </div>

          {/* PDF Attachment */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <FileText className="w-5 h-5 text-red-600" />
              Attach Material (Optional)
            </label>
            <label htmlFor="file-upload" className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors">
              <div className="flex flex-col items-center justify-center">
                {attachedFile ? (
                  <div className="text-center">
                    <FileText className="w-8 h-8 text-green-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-700 font-medium">{attachedFile.name}</p>
                    <p className="text-xs text-gray-500">{(attachedFile.size / 1024).toFixed(2)} KB</p>
                  </div>
                ) : (
                  <>
                    <FileText className="w-8 h-8 text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600">
                      <span className="font-semibold">Click to upload</span> or drag and drop
                    </p>
                    <p className="text-xs text-gray-400">PDF only (max 10MB)</p>
                  </>
                )}
              </div>
              <input 
                type="file" 
                id="file-upload" 
                accept="application/pdf"
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) {
                    if (file.type !== 'application/pdf') {
                      setError('Only PDF files are allowed');
                      e.target.value = '';
                      return;
                    }
                    if (file.size > 10 * 1024 * 1024) {
                      setError('File size must be less than 10MB');
                      e.target.value = '';
                      return;
                    }
                    setAttachedFile(file);
                  }
                }}
                className="hidden" 
              />
            </label>
            {attachedFile && (
              <button
                type="button"
                onClick={() => {
                  setAttachedFile(null);
                  document.getElementById('file-upload').value = '';
                }}
                className="text-sm text-red-500 hover:text-red-700 flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                Remove attachment
              </button>
            )}
          </div>

          {/* Description */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <FileText className="w-5 h-5 text-orange-600" />
              Description (Optional)
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Add details about this study session, topics to be covered, or any special instructions..."
              rows={4}
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors resize-none"
            />
          </div>

          {/* Preview Card */}
          {formData.subject && formData.title && (
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-5">
              <div className="flex items-start gap-4">
                <div className="text-4xl">{selectedSubject?.emoji || '📚'}</div>
                <div className="flex-1">
                  <h3 className="font-bold text-lg text-gray-800 mb-1">{formData.title}</h3>
                  <div className="flex items-center gap-4 text-sm text-gray-600 mb-2 flex-wrap">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-4 h-4" />
                      {formData.subject}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {formData.startDate} → {formData.endDate}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formData.expected_duration} min
                    </span>
                  </div>
                  {formData.description && (
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">{formData.description}</p>
                  )}
                  {attachedFile && (
                    <div className="inline-flex items-center gap-2 bg-green-100 px-3 py-1.5 rounded-lg">
                      <FileText className="w-4 h-4 text-green-700" />
                      <span className="text-sm font-medium text-green-900">{attachedFile.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !formData.subject || !formData.title || !formData.expected_duration || !formData.startDate || !formData.endDate}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin" />
                  Creating Room...
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  Create Room
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoomCreation;