// FILE PATH: frontend/src/components/student/StudyPlan.js
// ✅ This is the correct, simplified "form-only" component that matches your dashboard code.

import React, { useState, useEffect } from 'react';
import { Plus, Trash2, X, Save, File, Paperclip } from 'lucide-react';
import { routinesAPI } from '../../services/api';

const StudyPlanForm = ({ editingRoutine, onClose, onRoutineSaved }) => {
  const [formData, setFormData] = useState({
    title: '',
    type: 'weekly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    subjects: [{ name: '', targetHours: 0, pdf: null, pdfName: '' }],
    studyTimeSlots: [{ day: 'Monday', startTime: '09:00', endTime: '11:00' }]
  });

  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  useEffect(() => {
    if (editingRoutine) {
      const timesData = editingRoutine.times || {};
      const daysOfWeek = editingRoutine.days_of_week || [];
      const studyTimeSlots = daysOfWeek.length > 0
        ? daysOfWeek.map(day => ({
            day: day.charAt(0).toUpperCase() + day.slice(1),
            startTime: timesData.start || '09:00',
            endTime: timesData.end || '17:00'
          }))
        : [{ day: 'Monday', startTime: timesData.start || '09:00', endTime: timesData.end || '17:00' }];
      
      setFormData({
        title: editingRoutine.title || '',
        type: editingRoutine.type || 'weekly',
        startDate: editingRoutine.start_date ? editingRoutine.start_date.split('T')[0] : '',
        endDate: editingRoutine.end_date ? editingRoutine.end_date.split('T')[0] : '',
        subjects: (editingRoutine.subjects && editingRoutine.subjects.length > 0 ? editingRoutine.subjects : [{ name: '', targetHours: 0 }]).map(s => ({
          name: s.name,
          targetHours: s.target_hours || s.targetHours || 0,
          pdf: null,
          pdfName: s.pdf_name || ''
        })),
        studyTimeSlots: studyTimeSlots
      });
    }
  }, [editingRoutine]);

  const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubjectChange = (index, field, value) => {
    const newSubjects = [...formData.subjects];
    newSubjects[index][field] = value;
    setFormData({ ...formData, subjects: newSubjects });
  };

  const handleSubjectPDFUpload = (index, file) => {
    if (file && file.type === 'application/pdf' && file.size <= 10 * 1024 * 1024) {
      const newSubjects = [...formData.subjects];
      newSubjects[index].pdf = file;
      newSubjects[index].pdfName = file.name;
      setFormData({ ...formData, subjects: newSubjects });
    } else {
      alert('Please select a valid PDF file under 10MB.');
    }
  };

  const removeSubjectPDF = (index) => {
    const newSubjects = [...formData.subjects];
    newSubjects[index].pdf = null;
    newSubjects[index].pdfName = '';
    setFormData({ ...formData, subjects: newSubjects });
  };

  const handleTimeSlotChange = (index, field, value) => {
    const newSlots = [...formData.studyTimeSlots];
    newSlots[index][field] = value;
    setFormData({ ...formData, studyTimeSlots: newSlots });
  };

  const addSubject = () => setFormData({ ...formData, subjects: [...formData.subjects, { name: '', targetHours: 0, pdf: null, pdfName: '' }] });
  const removeSubject = (index) => setFormData({ ...formData, subjects: formData.subjects.filter((_, i) => i !== index) });
  const addTimeSlot = () => setFormData({ ...formData, studyTimeSlots: [...formData.studyTimeSlots, { day: 'Monday', startTime: '09:00', endTime: '11:00' }] });
  const removeTimeSlot = (index) => setFormData({ ...formData, studyTimeSlots: formData.studyTimeSlots.filter((_, i) => i !== index) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const firstTimeSlot = formData.studyTimeSlots[0] || { startTime: '09:00', endTime: '17:00' };
      const backendData = {
        title: formData.title,
        type: formData.type,
        start_date: formData.startDate,
        end_date: formData.endDate,
        subjects: formData.subjects.map(s => ({ name: s.name, target_hours: parseFloat(s.targetHours) || 0 })),
        times: { start: firstTimeSlot.startTime, end: firstTimeSlot.endTime },
        days_of_week: formData.studyTimeSlots.map(slot => slot.day.toLowerCase())
      };
      
      let routineId;
      if (editingRoutine) {
        await routinesAPI.update(editingRoutine._id, backendData);
        routineId = editingRoutine._id;
      } else {
        const response = await routinesAPI.create(backendData);
        routineId = response.data.routine._id;
      }
      
      for (const subject of formData.subjects) {
        if (subject.pdf) {
          const pdfFormData = new FormData();
          pdfFormData.append('pdf', subject.pdf);
          pdfFormData.append('subject_name', subject.name);
          await routinesAPI.uploadSubjectPDF(routineId, pdfFormData);
        }
      }
      
      alert('Routine saved successfully!');
      onRoutineSaved(); // This tells the dashboard to close and refresh
    } catch (error) {
      alert(`Error: ${error.response?.data?.message || 'Failed to save routine'}`);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-3xl font-bold text-gray-800">{editingRoutine ? 'Edit Routine' : 'Create New Routine'}</h2>
        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full"><X className="h-6 w-6 text-gray-600" /></button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Routine Title</label>
            <input type="text" name="title" value={formData.title} onChange={handleInputChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500" placeholder="e.g., Weekly Exam Prep" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
            <select name="type" value={formData.type} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
            <input type="date" name="startDate" value={formData.startDate} onChange={handleInputChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
            <input type="date" name="endDate" value={formData.endDate} onChange={handleInputChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500" />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="block text-sm font-medium text-gray-700">Subjects & PDF Attachments</label>
            <button type="button" onClick={addSubject} className="flex items-center text-green-600 hover:text-green-700 text-sm"><Plus className="h-4 w-4 mr-1" /> Add Subject</button>
          </div>
          <div className="space-y-4">
            {formData.subjects.map((subject, index) => (
              <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="flex items-center space-x-3 mb-3">
                  <input type="text" value={subject.name} onChange={(e) => handleSubjectChange(index, 'name', e.target.value)} placeholder="Subject name" required className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500" />
                  <input type="number" value={subject.targetHours || ''} onChange={(e) => handleSubjectChange(index, 'targetHours', e.target.value)} placeholder="Hours" min="0" step="0.5" className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500" />
                  {formData.subjects.length > 1 && (<button type="button" onClick={() => removeSubject(index)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="h-5 w-5" /></button>)}
                </div>
                <div className="mt-2">
                  {!subject.pdf && !subject.pdfName ? (
                    <label className="flex items-center space-x-2 px-4 py-2 bg-white hover:bg-green-50 border-2 border-dashed rounded-lg cursor-pointer">
                      <Paperclip className="h-4 w-4 text-gray-500" />
                      <span className="text-sm text-gray-600">Attach PDF (optional)</span>
                      <input type="file" accept=".pdf" onChange={(e) => handleSubjectPDFUpload(index, e.target.files[0])} className="hidden" />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between px-4 py-2 bg-green-50 border rounded-lg">
                      <div className="flex items-center space-x-2"><File className="h-4 w-4 text-green-600" /><span className="text-sm font-medium">{subject.pdfName || subject.pdf?.name}</span></div>
                      <button type="button" onClick={() => removeSubjectPDF(index)} className="text-red-600 p-1 rounded"><X className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="block text-sm font-medium text-gray-700">Study Time Slots</label>
            <button type="button" onClick={addTimeSlot} className="flex items-center text-green-600 hover:text-green-700 text-sm"><Plus className="h-4 w-4 mr-1" /> Add Slot</button>
          </div>
          <div className="space-y-3">
            {formData.studyTimeSlots.map((slot, index) => (
              <div key={index} className="flex items-center space-x-3">
                <select value={slot.day} onChange={(e) => handleTimeSlotChange(index, 'day', e.target.value)} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500">
                  {daysOfWeek.map(day => <option key={day} value={day}>{day}</option>)}
                </select>
                <input type="time" value={slot.startTime} onChange={(e) => handleTimeSlotChange(index, 'startTime', e.target.value)} className="w-32 px-4 py-2 border border-gray-300 rounded-lg" />
                <span className="text-gray-500">to</span>
                <input type="time" value={slot.endTime} onChange={(e) => handleTimeSlotChange(index, 'endTime', e.target.value)} className="w-32 px-4 py-2 border border-gray-300 rounded-lg" />
                {formData.studyTimeSlots.length > 1 && (<button type="button" onClick={() => removeTimeSlot(index)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="h-5 w-5" /></button>)}
              </div>
            ))}
          </div>
        </div>
        <div className="flex space-x-4 pt-6">
          <button type="button" onClick={onClose} className="flex-1 px-6 py-3 border rounded-lg hover:bg-gray-50">Cancel</button>
          <button type="submit" className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center">
            <Save className="h-5 w-5 mr-2" />
            {editingRoutine ? 'Update Routine' : 'Create Routine'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StudyPlanForm;