// ============================================
// FILE: /Users/nabin/Desktop/Myapp/frontend/src/components/teacher/RoomCreation.js
// PURPOSE: REPLACE your existing RoomCreation.js with this enhanced version
// ============================================

import React, { useState } from 'react';
import { X, BookOpen, Clock, FileText, Plus, Sparkles } from 'lucide-react';
import { roomsAPI } from '../../services/api';

const RoomCreation = ({ onClose, onRoomCreated }) => {
  const [formData, setFormData] = useState({
    subject: '',
    title: '',
    code: '',
    expected_duration: 60,
    description: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const generateCode = () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setFormData(prev => ({ ...prev, code }));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.subject || !formData.title) {
      setError('Please select a subject and enter a title');
      return;
    }

    if (!formData.code || formData.code.length < 6) {
      setError('Room code must be at least 6 characters');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await roomsAPI.create(formData);
      onRoomCreated(response.data.room);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  const selectedSubject = subjects.find(s => s.value === formData.subject);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-2xl">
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
              onClick={onClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-all"
              disabled={loading}
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
              {error}
            </div>
          )}

          {/* Subject Selection */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <BookOpen className="w-5 h-5 text-blue-600" />
              Select Subject *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {subjects.map((subject) => (
                <button
                  key={subject.value}
                  type="button"
                  onClick={() => handleChange('subject', subject.value)}
                  className={`p-4 rounded-xl border-2 transition-all text-center hover:scale-105 ${
                    formData.subject === subject.value
                      ? 'border-blue-500 bg-blue-50 shadow-md'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="text-3xl mb-2">{subject.emoji}</div>
                  <div className="text-sm font-medium text-gray-700">{subject.value}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Room Title */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <FileText className="w-5 h-5 text-purple-600" />
              Room Title *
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
            <p className="text-sm text-gray-500">Click "Generate" for a suggested title based on your subject</p>
          </div>

          {/* Room Code */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <span className="text-xl">🔑</span>
              Room Code *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formData.code}
                onChange={(e) => handleChange('code', e.target.value.toUpperCase())}
                placeholder="MATH01"
                minLength={6}
                className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors uppercase font-mono"
                required
              />
              <button
                type="button"
                onClick={generateCode}
                className="px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all font-semibold"
              >
                Generate
              </button>
            </div>
            <p className="text-sm text-gray-500">Students will use this code to join the room (min. 6 characters)</p>
          </div>

          {/* Duration Selection */}
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-lg font-semibold text-gray-800">
              <Clock className="w-5 h-5 text-green-600" />
              Expected Duration *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {durations.map((duration) => (
                <button
                  key={duration.value}
                  type="button"
                  onClick={() => handleChange('expected_duration', duration.value)}
                  className={`p-4 rounded-xl border-2 transition-all text-left hover:scale-105 ${
                    formData.expected_duration === duration.value
                      ? 'border-green-500 bg-green-50 shadow-md'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="font-semibold text-gray-800">{duration.label}</div>
                  <div className="text-sm text-gray-500">{duration.desc}</div>
                </button>
              ))}
            </div>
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
          {formData.subject && formData.title && formData.code && (
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200 rounded-xl p-5">
              <div className="flex items-start gap-4">
                <div className="text-4xl">{selectedSubject?.emoji}</div>
                <div className="flex-1">
                  <h3 className="font-bold text-lg text-gray-800 mb-1">{formData.title}</h3>
                  <div className="flex items-center gap-4 text-sm text-gray-600 mb-2 flex-wrap">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-4 h-4" />
                      {formData.subject}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {durations.find(d => d.value === formData.expected_duration)?.label}
                    </span>
                  </div>
                  {formData.description && (
                    <p className="text-sm text-gray-600 mb-3">{formData.description}</p>
                  )}
                  <div className="inline-flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg shadow-sm">
                    <span className="text-xs font-medium text-gray-500">Room Code:</span>
                    <span className="text-sm font-mono font-bold text-blue-600">{formData.code}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !formData.subject || !formData.title || !formData.code}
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