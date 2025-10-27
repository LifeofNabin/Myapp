// frontend/src/components/student/StudentDashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  PlayCircle,
  Plus,
  Upload,
  Edit,
  Trash2
} from 'lucide-react';
import StudyPlan from './StudyPlan';
import StudentPDFViewer from './StudentPDFViewer';
import WebcamMonitor from './WebcamMonitor';
import Notifications from '../shared/Notifications';
import { authAPI, routinesAPI } from '../../services/api';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [routines, setRoutines] = useState([]);
  const [selectedRoutine, setSelectedRoutine] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [uploadedPDFs, setUploadedPDFs] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    type: 'weekly',
    startDate: '',
    endDate: '',
    subjects: [{ name: '', targetHours: 0 }],
    studyTimeSlots: [{ day: 'Monday', startTime: '', endTime: '' }]
  });
  const [loading, setLoading] = useState(true);

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  useEffect(() => {
    fetchUserData();
    fetchRoutines();
  }, []);

  // Fetch current logged-in user
  const fetchUserData = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      setUser(response.data);
    } catch (error) {
      console.error('Error fetching user:', error);
      navigate('/login');
    }
  };

  // Fetch all routines
  const fetchRoutines = async () => {
    try {
      const response = await routinesAPI.getAll();
      setRoutines(response.data);
    } catch (error) {
      console.error('Error fetching routines:', error);
    } finally {
      setLoading(false);
    }
  };

  // Form handlers
  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubjectChange = (index, field, value) => {
    const newSubjects = [...formData.subjects];
    newSubjects[index][field] = value;
    setFormData({ ...formData, subjects: newSubjects });
  };

  const addSubject = () => {
    setFormData({
      ...formData,
      subjects: [...formData.subjects, { name: '', targetHours: 0 }]
    });
  };

  const removeSubject = (index) => {
    setFormData({
      ...formData,
      subjects: formData.subjects.filter((_, i) => i !== index)
    });
  };

  const handleTimeSlotChange = (index, field, value) => {
    const newTimeSlots = [...formData.studyTimeSlots];
    newTimeSlots[index][field] = value;
    setFormData({ ...formData, studyTimeSlots: newTimeSlots });
  };

  const addTimeSlot = () => {
    setFormData({
      ...formData,
      studyTimeSlots: [...formData.studyTimeSlots, { day: 'Monday', startTime: '', endTime: '' }]
    });
  };

  const removeTimeSlot = (index) => {
    setFormData({
      ...formData,
      studyTimeSlots: formData.studyTimeSlots.filter((_, i) => i !== index)
    });
  };

  const resetForm = () => {
    setFormData({
      title: '',
      type: 'weekly',
      startDate: '',
      endDate: '',
      subjects: [{ name: '', targetHours: 0 }],
      studyTimeSlots: [{ day: 'Monday', startTime: '', endTime: '' }]
    });
  };

  // Create or update routine
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        subjects: formData.subjects.map(subject => ({
          ...subject,
          targetHours: parseFloat(subject.targetHours)
        }))
      };

      if (editingRoutine) {
        await routinesAPI.update(editingRoutine._id, payload);
      } else {
        await routinesAPI.create(payload);
      }

      setShowCreateForm(false);
      setEditingRoutine(null);
      resetForm();
      fetchRoutines();
    } catch (error) {
      console.error('Error saving routine:', error);
    }
  };

  const handleEdit = (routine) => {
    setEditingRoutine(routine);
    setFormData({
      title: routine.title,
      type: routine.type,
      startDate: routine.startDate.split('T')[0],
      endDate: routine.endDate.split('T')[0],
      subjects: routine.subjects.map(subject => ({
        name: subject.name,
        targetHours: subject.targetHours
      })),
      studyTimeSlots: routine.studyTimeSlots
    });
    setShowCreateForm(true);
  };

  const handleDelete = async (routineId) => {
    if (!window.confirm('Are you sure you want to delete this routine?')) return;

    try {
      await routinesAPI.delete(routineId);
      fetchRoutines();
    } catch (error) {
      console.error('Error deleting routine:', error);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    const validPDFs = files.filter(file => file.type === 'application/pdf' && file.size <= 10485760);
    setUploadedPDFs(validPDFs.map(file => ({
      file,
      originalName: file.name
    })));
  };

  const handleStartSession = () => {
    if (!selectedSubject) return;
    navigate('/student/pdf-viewer', {
      state: { session: { routine: selectedRoutine, subject: selectedSubject, pdfs: uploadedPDFs } }
    });
  };

  const onBack = () => {
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-green-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // The rest of your component (create form, routine list, subject selection, etc.)
  // remains the same as your previous code, just make sure to remove all direct axios calls
  // and use routinesAPI or authAPI calls instead

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-8">
      {/* Main Dashboard content */}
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

export default StudentDashboard;
