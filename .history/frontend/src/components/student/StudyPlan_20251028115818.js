import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit,
  PlayCircle,
  Target,
  BookOpen,
  X,
  Save,
  Upload
} from 'lucide-react';
import { routinesAPI } from '../../services/api';

const StudyPlan = ({ routines, onBack, onRoutineCreated, onStartSession }) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    type: 'weekly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    subjects: [{ name: '', targetHours: 0 }],
    studyTimeSlots: [{ day: 'Monday', startTime: '09:00', endTime: '11:00' }]
  });
  const [selectedRoutine, setSelectedRoutine] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [uploadedPDFs, setUploadedPDFs] = useState([]);

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubjectChange = (index, field, value) => {
    const newSubjects = [...formData.subjects];
    newSubjects[index][field] = value;
    setFormData({ ...formData, subjects: newSubjects });
  };

  const handleTimeSlotChange = (index, field, value) => {
    const newSlots = [...formData.studyTimeSlots];
    newSlots[index][field] = value;
    setFormData({ ...formData, studyTimeSlots: newSlots });
  };

  const addSubject = () => {
    setFormData({
      ...formData,
      subjects: [...formData.subjects, { name: '', targetHours: 0 }]
    });
  };

  const removeSubject = (index) => {
    const newSubjects = formData.subjects.filter((_, i) => i !== index);
    setFormData({ ...formData, subjects: newSubjects });
  };

  const addTimeSlot = () => {
    setFormData({
      ...formData,
      studyTimeSlots: [...formData.studyTimeSlots, { day: 'Monday', startTime: '09:00', endTime: '11:00' }]
    });
  };

  const removeTimeSlot = (index) => {
    const newSlots = formData.studyTimeSlots.filter((_, i) => i !== index);
    setFormData({ ...formData, studyTimeSlots: newSlots });
  };

  // ✅ FIXED: Transform data to match backend field names
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    console.log('🚀 Submitting routine form...');
    console.log('📤 Form data (before transform):', formData);
    console.log('📤 Study time slots:', JSON.stringify(formData.studyTimeSlots, null, 2));
    
    // Transform data to match backend expectations
    const backendData = {
      title: formData.title,
      type: formData.type,
      start_date: formData.startDate,  // snake_case for backend
      end_date: formData.endDate,      // snake_case for backend
      subjects: formData.subjects,
      times: formData.studyTimeSlots.map(slot => ({
        day: slot.day,
        start: slot.startTime,  // backend expects 'start' not 'startTime'
        end: slot.endTime       // backend expects 'end' not 'endTime'
      }))
    };
    
    console.log('📤 Transformed data for backend:', backendData);
    console.log('📤 Transformed times:', JSON.stringify(backendData.times, null, 2));
    
    try {
      if (editingRoutine) {
        console.log('✏️ Updating routine:', editingRoutine._id);
        const response = await routinesAPI.update(editingRoutine._id, backendData);
        console.log('✅ Update response:', response.data);
      } else {
        console.log('➕ Creating new routine...');
        const response = await routinesAPI.create(backendData);
        console.log('✅ Create response:', response.data);
      }
      
      setShowCreateForm(false);
      setEditingRoutine(null);
      onRoutineCreated();
      resetForm();
      alert('Routine saved successfully!');
    } catch (error) {
      console.error('❌ Error saving routine:', error);
      console.log('📥 Error response:', error.response?.data);
      console.log('📥 Error status:', error.response?.status);
      
      const errorMessage = error.response?.data?.message || error.message || 'Failed to save routine';
      alert(`Error: ${errorMessage}`);
    }
  };

  // ✅ FIXED: Use correct API method name (delete)
  const handleDelete = async (routineId) => {
    if (!window.confirm('Are you sure you want to delete this routine?')) return;
    
    try {
      console.log('🗑️ Deleting routine:', routineId);
      await routinesAPI.delete(routineId);
      console.log('✅ Routine deleted');
      onRoutineCreated();
      alert('Routine deleted successfully!');
    } catch (error) {
      console.error('❌ Error deleting routine:', error);
      alert('Failed to delete routine');
    }
  };

  const handleEdit = (routine) => {
    setEditingRoutine(routine);
    // Transform backend data (snake_case) to frontend format (camelCase)
    setFormData({
      title: routine.title,
      type: routine.type,
      startDate: routine.start_date ? routine.start_date.split('T')[0] : routine.startDate.split('T')[0],
      endDate: routine.end_date ? routine.end_date.split('T')[0] : routine.endDate.split('T')[0],
      subjects: routine.subjects,
      studyTimeSlots: (routine.times || routine.studyTimeSlots || []).map(slot => ({
        day: slot.day,
        startTime: slot.start || slot.startTime,  // transform 'start' to 'startTime'
        endTime: slot.end || slot.endTime         // transform 'end' to 'endTime'
      }))
    });
    setShowCreateForm(true);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      type: 'weekly',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      subjects: [{ name: '', targetHours: 0 }],
      studyTimeSlots: [{ day: 'Monday', startTime: '09:00', endTime: '11:00' }]
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 3) {
      alert('Maximum 3 PDFs allowed');
      return;
    }

    const uploadFormData = new FormData();
    files.forEach(file => uploadFormData.append('pdfs', file));

    try {
      console.log('📤 Uploading PDFs...');
      const response = await routinesAPI.uploadPDFs(uploadFormData);
      console.log('✅ PDFs uploaded:', response.data);
      setUploadedPDFs(response.data.files);
    } catch (error) {
      console.error('❌ Error uploading PDFs:', error);
      alert('Failed to upload PDFs');
    }
  };

  const handleStartSession = () => {
    if (!selectedSubject) {
      alert('Please select a subject');
      return;
    }
    onStartSession(selectedRoutine, { ...selectedSubject, pdfs: uploadedPDFs });
  };

  if (showCreateForm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-800">
                {editingRoutine ? 'Edit Routine' : 'Create Study Routine'}
              </h2>
              <button
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingRoutine(null);
                  resetForm();
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Routine Title
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="e.g., Weekly Study Plan"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Type
                  </label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Subjects */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700">
                    Subjects & Target Hours
                  </label>
                  <button
                    type="button"
                    onClick={addSubject}
                    className="flex items-center text-green-600 hover:text-green-700 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Subject
                  </button>
                </div>
                <div className="space-y-3">
                  {formData.subjects.map((subject, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <input
                        type="text"
                        value={subject.name}
                        onChange={(e) => handleSubjectChange(index, 'name', e.target.value)}
                        placeholder="Subject name"
                        required
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <input
                        type="number"
                        value={subject.targetHours}
                        onChange={(e) => handleSubjectChange(index, 'targetHours', parseFloat(e.target.value))}
                        placeholder="Hours"
                        min="0"
                        step="0.5"
                        required
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      {formData.subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSubject(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Study Time Slots */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700">
                    Study Time Slots
                  </label>
                  <button
                    type="button"
                    onClick={addTimeSlot}
                    className="flex items-center text-green-600 hover:text-green-700 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Slot
                  </button>
                </div>
                <div className="space-y-3">
                  {formData.studyTimeSlots.map((slot, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <select
                        value={slot.day}
                        onChange={(e) => handleTimeSlotChange(index, 'day', e.target.value)}
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      >
                        {daysOfWeek.map(day => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => handleTimeSlotChange(index, 'startTime', e.target.value)}
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <span className="text-gray-500">to</span>
                      <input
                        type="time"
                        value={slot.endTime}
                        onChange={(e) => handleTimeSlotChange(index, 'endTime', e.target.value)}
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      {formData.studyTimeSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTimeSlot(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex space-x-4 pt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setEditingRoutine(null);
                    resetForm();
                  }}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center"
                >
                  <Save className="h-5 w-5 mr-2" />
                  {editingRoutine ? 'Update Routine' : 'Create Routine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (selectedRoutine) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-800">{selectedRoutine.title}</h2>
              <button
                onClick={() => {
                  setSelectedRoutine(null);
                  setSelectedSubject(null);
                  setUploadedPDFs([]);
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>

            <div className="mb-8">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Select Subject to Study</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedRoutine.subjects.map((subject, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedSubject(subject)}
                    className={`p-6 rounded-xl border-2 transition-all ${
                      selectedSubject?.name === subject.name
                        ? 'border-green-600 bg-green-50'
                        : 'border-gray-200 hover:border-green-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-lg font-semibold text-gray-800">{subject.name}</h4>
                      <BookOpen className="h-6 w-6 text-green-600" />
                    </div>
                    <div className="flex justify-between text-sm text-gray-600 mb-2">
                      <span>Progress</span>
                      <span>{subject.hoursCompleted || 0}/{subject.targetHours}h</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${((subject.hoursCompleted || 0) / subject.targetHours) * 100}%`
                        }}
                      ></div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {selectedSubject && (
              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Upload Study Materials (Optional)</h3>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center">
                  <input
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    id="pdf-upload"
                  />
                  <label
                    htmlFor="pdf-upload"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <Upload className="h-12 w-12 text-gray-400 mb-3" />
                    <p className="text-gray-600 mb-1">Click to upload PDFs</p>
                    <p className="text-sm text-gray-500">Maximum 3 files, 10MB each</p>
                  </label>
                  {uploadedPDFs.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {uploadedPDFs.map((pdf, index) => (
                        <div key={index} className="flex items-center justify-center text-sm text-gray-700">
                          <BookOpen className="h-4 w-4 mr-2 text-green-600" />
                          {pdf.originalName}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleStartSession}
              disabled={!selectedSubject}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl flex items-center justify-center text-lg font-semibold transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              <PlayCircle className="h-6 w-6 mr-2" />
              Start Study Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-800"
          >
            ← Back to Dashboard
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Study Plans</h1>
          <button
            onClick={() => setShowCreateForm(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg flex items-center transition-colors"
          >
            <Plus className="h-5 w-5 mr-2" />
            Create New Routine
          </button>
        </div>

        {routines.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Calendar className="h-24 w-24 text-gray-300 mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-gray-800 mb-4">No Study Routines Yet</h2>
            <p className="text-gray-600 mb-6">
              Create your first study routine to start organizing your learning journey
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg inline-flex items-center transition-colors"
            >
              <Plus className="h-5 w-5 mr-2" />
              Create Study Routine
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {routines.map((routine) => (
              <div
                key={routine._id}
                className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-1">{routine.title}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        {routine.type}
                      </span>
                      <span className="flex items-center">
                        <Clock className="h-4 w-4 mr-1" />
                        {new Date(routine.startDate).toLocaleDateString()} - {new Date(routine.endDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(routine)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(routine._id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4 mb-6">
                  {routine.subjects.map((subject, index) => (
                    <div key={index}>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="font-medium text-gray-700">{subject.name}</span>
                        <span className="text-gray-600">
                          {subject.hoursCompleted || 0}/{subject.targetHours}h
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div
                          className="bg-green-600 h-2.5 rounded-full transition-all"
                          style={{
                            width: `${Math.min(((subject.hoursCompleted || 0) / subject.targetHours) * 100, 100)}%`
                          }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Study Schedule</h4>
                  <div className="space-y-1">
                    {routine.studyTimeSlots.map((slot, index) => (
                      <div key={index} className="flex items-center text-sm text-gray-600">
                        <Clock className="h-4 w-4 mr-2 text-green-600" />
                        {slot.day}: {slot.startTime} - {slot.endTime}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setSelectedRoutine(routine)}
                  className="w-full mt-6 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg flex items-center justify-center transition-colors"
                >
                  <PlayCircle className="h-5 w-5 mr-2" />
                  Start Session
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudyPlan;import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit,
  PlayCircle,
  Target,
  BookOpen,
  X,
  Save,
  Upload
} from 'lucide-react';
import { routinesAPI } from '../../services/api';

const StudyPlan = ({ routines, onBack, onRoutineCreated, onStartSession }) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    type: 'weekly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    subjects: [{ name: '', targetHours: 0 }],
    studyTimeSlots: [{ day: 'Monday', startTime: '09:00', endTime: '11:00' }]
  });
  const [selectedRoutine, setSelectedRoutine] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [uploadedPDFs, setUploadedPDFs] = useState([]);

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubjectChange = (index, field, value) => {
    const newSubjects = [...formData.subjects];
    newSubjects[index][field] = value;
    setFormData({ ...formData, subjects: newSubjects });
  };

  const handleTimeSlotChange = (index, field, value) => {
    const newSlots = [...formData.studyTimeSlots];
    newSlots[index][field] = value;
    setFormData({ ...formData, studyTimeSlots: newSlots });
  };

  const addSubject = () => {
    setFormData({
      ...formData,
      subjects: [...formData.subjects, { name: '', targetHours: 0 }]
    });
  };

  const removeSubject = (index) => {
    const newSubjects = formData.subjects.filter((_, i) => i !== index);
    setFormData({ ...formData, subjects: newSubjects });
  };

  const addTimeSlot = () => {
    setFormData({
      ...formData,
      studyTimeSlots: [...formData.studyTimeSlots, { day: 'Monday', startTime: '09:00', endTime: '11:00' }]
    });
  };

  const removeTimeSlot = (index) => {
    const newSlots = formData.studyTimeSlots.filter((_, i) => i !== index);
    setFormData({ ...formData, studyTimeSlots: newSlots });
  };

  // ✅ FIXED: Transform data to match backend field names
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    console.log('🚀 Submitting routine form...');
    console.log('📤 Form data (before transform):', formData);
    console.log('📤 Study time slots:', JSON.stringify(formData.studyTimeSlots, null, 2));
    
    // Transform data to match backend expectations
    const backendData = {
      title: formData.title,
      type: formData.type,
      start_date: formData.startDate,  // snake_case for backend
      end_date: formData.endDate,      // snake_case for backend
      subjects: formData.subjects,
      times: formData.studyTimeSlots.map(slot => ({
        day: slot.day,
        start: slot.startTime,  // backend expects 'start' not 'startTime'
        end: slot.endTime       // backend expects 'end' not 'endTime'
      }))
    };
    
    console.log('📤 Transformed data for backend:', backendData);
    console.log('📤 Transformed times:', JSON.stringify(backendData.times, null, 2));
    
    try {
      if (editingRoutine) {
        console.log('✏️ Updating routine:', editingRoutine._id);
        const response = await routinesAPI.update(editingRoutine._id, backendData);
        console.log('✅ Update response:', response.data);
      } else {
        console.log('➕ Creating new routine...');
        const response = await routinesAPI.create(backendData);
        console.log('✅ Create response:', response.data);
      }
      
      setShowCreateForm(false);
      setEditingRoutine(null);
      onRoutineCreated();
      resetForm();
      alert('Routine saved successfully!');
    } catch (error) {
      console.error('❌ Error saving routine:', error);
      console.log('📥 Error response:', error.response?.data);
      console.log('📥 Error status:', error.response?.status);
      
      const errorMessage = error.response?.data?.message || error.message || 'Failed to save routine';
      alert(`Error: ${errorMessage}`);
    }
  };

  // ✅ FIXED: Use correct API method name (delete)
  const handleDelete = async (routineId) => {
    if (!window.confirm('Are you sure you want to delete this routine?')) return;
    
    try {
      console.log('🗑️ Deleting routine:', routineId);
      await routinesAPI.delete(routineId);
      console.log('✅ Routine deleted');
      onRoutineCreated();
      alert('Routine deleted successfully!');
    } catch (error) {
      console.error('❌ Error deleting routine:', error);
      alert('Failed to delete routine');
    }
  };

  const handleEdit = (routine) => {
    setEditingRoutine(routine);
    // Transform backend data (snake_case) to frontend format (camelCase)
    setFormData({
      title: routine.title,
      type: routine.type,
      startDate: routine.start_date ? routine.start_date.split('T')[0] : routine.startDate.split('T')[0],
      endDate: routine.end_date ? routine.end_date.split('T')[0] : routine.endDate.split('T')[0],
      subjects: routine.subjects,
      studyTimeSlots: (routine.times || routine.studyTimeSlots || []).map(slot => ({
        day: slot.day,
        startTime: slot.start || slot.startTime,  // transform 'start' to 'startTime'
        endTime: slot.end || slot.endTime         // transform 'end' to 'endTime'
      }))
    });
    setShowCreateForm(true);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      type: 'weekly',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      subjects: [{ name: '', targetHours: 0 }],
      studyTimeSlots: [{ day: 'Monday', startTime: '09:00', endTime: '11:00' }]
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 3) {
      alert('Maximum 3 PDFs allowed');
      return;
    }

    const uploadFormData = new FormData();
    files.forEach(file => uploadFormData.append('pdfs', file));

    try {
      console.log('📤 Uploading PDFs...');
      const response = await routinesAPI.uploadPDFs(uploadFormData);
      console.log('✅ PDFs uploaded:', response.data);
      setUploadedPDFs(response.data.files);
    } catch (error) {
      console.error('❌ Error uploading PDFs:', error);
      alert('Failed to upload PDFs');
    }
  };

  const handleStartSession = () => {
    if (!selectedSubject) {
      alert('Please select a subject');
      return;
    }
    onStartSession(selectedRoutine, { ...selectedSubject, pdfs: uploadedPDFs });
  };

  if (showCreateForm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-800">
                {editingRoutine ? 'Edit Routine' : 'Create Study Routine'}
              </h2>
              <button
                onClick={() => {
                  setShowCreateForm(false);
                  setEditingRoutine(null);
                  resetForm();
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Routine Title
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="e.g., Weekly Study Plan"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Type
                  </label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    name="startDate"
                    value={formData.startDate}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Subjects */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700">
                    Subjects & Target Hours
                  </label>
                  <button
                    type="button"
                    onClick={addSubject}
                    className="flex items-center text-green-600 hover:text-green-700 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Subject
                  </button>
                </div>
                <div className="space-y-3">
                  {formData.subjects.map((subject, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <input
                        type="text"
                        value={subject.name}
                        onChange={(e) => handleSubjectChange(index, 'name', e.target.value)}
                        placeholder="Subject name"
                        required
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <input
                        type="number"
                        value={subject.targetHours}
                        onChange={(e) => handleSubjectChange(index, 'targetHours', parseFloat(e.target.value))}
                        placeholder="Hours"
                        min="0"
                        step="0.5"
                        required
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      {formData.subjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSubject(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Study Time Slots */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700">
                    Study Time Slots
                  </label>
                  <button
                    type="button"
                    onClick={addTimeSlot}
                    className="flex items-center text-green-600 hover:text-green-700 text-sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Slot
                  </button>
                </div>
                <div className="space-y-3">
                  {formData.studyTimeSlots.map((slot, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <select
                        value={slot.day}
                        onChange={(e) => handleTimeSlotChange(index, 'day', e.target.value)}
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      >
                        {daysOfWeek.map(day => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={slot.startTime}
                        onChange={(e) => handleTimeSlotChange(index, 'startTime', e.target.value)}
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <span className="text-gray-500">to</span>
                      <input
                        type="time"
                        value={slot.endTime}
                        onChange={(e) => handleTimeSlotChange(index, 'endTime', e.target.value)}
                        className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      {formData.studyTimeSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTimeSlot(index)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex space-x-4 pt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setEditingRoutine(null);
                    resetForm();
                  }}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center"
                >
                  <Save className="h-5 w-5 mr-2" />
                  {editingRoutine ? 'Update Routine' : 'Create Routine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (selectedRoutine) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-800">{selectedRoutine.title}</h2>
              <button
                onClick={() => {
                  setSelectedRoutine(null);
                  setSelectedSubject(null);
                  setUploadedPDFs([]);
                }}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>

            <div className="mb-8">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Select Subject to Study</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedRoutine.subjects.map((subject, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedSubject(subject)}
                    className={`p-6 rounded-xl border-2 transition-all ${
                      selectedSubject?.name === subject.name
                        ? 'border-green-600 bg-green-50'
                        : 'border-gray-200 hover:border-green-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-lg font-semibold text-gray-800">{subject.name}</h4>
                      <BookOpen className="h-6 w-6 text-green-600" />
                    </div>
                    <div className="flex justify-between text-sm text-gray-600 mb-2">
                      <span>Progress</span>
                      <span>{subject.hoursCompleted || 0}/{subject.targetHours}h</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${((subject.hoursCompleted || 0) / subject.targetHours) * 100}%`
                        }}
                      ></div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {selectedSubject && (
              <div className="mb-8">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Upload Study Materials (Optional)</h3>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center">
                  <input
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                    id="pdf-upload"
                  />
                  <label
                    htmlFor="pdf-upload"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <Upload className="h-12 w-12 text-gray-400 mb-3" />
                    <p className="text-gray-600 mb-1">Click to upload PDFs</p>
                    <p className="text-sm text-gray-500">Maximum 3 files, 10MB each</p>
                  </label>
                  {uploadedPDFs.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {uploadedPDFs.map((pdf, index) => (
                        <div key={index} className="flex items-center justify-center text-sm text-gray-700">
                          <BookOpen className="h-4 w-4 mr-2 text-green-600" />
                          {pdf.originalName}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleStartSession}
              disabled={!selectedSubject}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-4 rounded-xl flex items-center justify-center text-lg font-semibold transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              <PlayCircle className="h-6 w-6 mr-2" />
              Start Study Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-800"
          >
            ← Back to Dashboard
          </button>
          <h1 className="text-3xl font-bold text-gray-800">Study Plans</h1>
          <button
            onClick={() => setShowCreateForm(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg flex items-center transition-colors"
          >
            <Plus className="h-5 w-5 mr-2" />
            Create New Routine
          </button>
        </div>

        {routines.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <Calendar className="h-24 w-24 text-gray-300 mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-gray-800 mb-4">No Study Routines Yet</h2>
            <p className="text-gray-600 mb-6">
              Create your first study routine to start organizing your learning journey
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg inline-flex items-center transition-colors"
            >
              <Plus className="h-5 w-5 mr-2" />
              Create Study Routine
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {routines.map((routine) => (
              <div
                key={routine._id}
                className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-800 mb-1">{routine.title}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        {routine.type}
                      </span>
                      <span className="flex items-center">
                        <Clock className="h-4 w-4 mr-1" />
                        {new Date(routine.startDate).toLocaleDateString()} - {new Date(routine.endDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(routine)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(routine._id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4 mb-6">
                  {routine.subjects.map((subject, index) => (
                    <div key={index}>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="font-medium text-gray-700">{subject.name}</span>
                        <span className="text-gray-600">
                          {subject.hoursCompleted || 0}/{subject.targetHours}h
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div
                          className="bg-green-600 h-2.5 rounded-full transition-all"
                          style={{
                            width: `${Math.min(((subject.hoursCompleted || 0) / subject.targetHours) * 100, 100)}%`
                          }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Study Schedule</h4>
                  <div className="space-y-1">
                    {routine.studyTimeSlots.map((slot, index) => (
                      <div key={index} className="flex items-center text-sm text-gray-600">
                        <Clock className="h-4 w-4 mr-2 text-green-600" />
                        {slot.day}: {slot.startTime} - {slot.endTime}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setSelectedRoutine(routine)}
                  className="w-full mt-6 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg flex items-center justify-center transition-colors"
                >
                  <PlayCircle className="h-5 w-5 mr-2" />
                  Start Session
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudyPlan;