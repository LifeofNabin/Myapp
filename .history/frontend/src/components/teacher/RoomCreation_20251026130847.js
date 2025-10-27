import React, { useState } from 'react';
import axios from 'axios';
import {
  Plus,
  X,
  Upload,
  FileText,
  Trash2,
  Users,
  Save,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

const RoomCreation = ({ onBack, onRoomCreated }) => {
  const [formData, setFormData] = useState({
    title: '',
    code: '',
    description: ''
  });
  const [pdfs, setPdfs] = useState([]);
  const [studentEmails, setStudentEmails] = useState(['']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handlePDFUpload = (e) => {
    const files = Array.from(e.target.files);
    const validPDFs = files.filter(file => file.type === 'application/pdf' && file.size <= 10485760);
    
    if (validPDFs.length !== files.length) {
      setError('Some files were rejected. Only PDFs under 10MB are allowed.');
    }
    
    setPdfs([...pdfs, ...validPDFs]);
    setError('');
  };

  const removePDF = (index) => {
    setPdfs(pdfs.filter((_, i) => i !== index));
  };

  const handleEmailChange = (index, value) => {
    const newEmails = [...studentEmails];
    newEmails[index] = value;
    setStudentEmails(newEmails);
  };

  const addEmailField = () => {
    setStudentEmails([...studentEmails, '']);
  };

  const removeEmailField = (index) => {
    setStudentEmails(studentEmails.filter((_, i) => i !== index));
  };

  const generateRoomCode = () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setFormData({ ...formData, code });
  };

  const validateStep1 = () => {
    if (!formData.title.trim()) {
      setError('Room title is required');
      return false;
    }
    if (!formData.code.trim() || formData.code.length < 6) {
      setError('Room code must be at least 6 characters');
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
      setError('');
    } else if (step === 2) {
      setStep(3);
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateStep1()) return;

    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // Create room
      const roomResponse = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/rooms`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const roomId = roomResponse.data._id;

      // Upload PDFs if any
      if (pdfs.length > 0) {
        const pdfFormData = new FormData();
        pdfs.forEach(pdf => pdfFormData.append('pdfs', pdf));

        await axios.post(
          `${process.env.REACT_APP_API_URL}/api/rooms/${roomId}/upload-pdfs`,
          pdfFormData,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'multipart/form-data'
            }
          }
        );
      }

      // Add students if any
      const validEmails = studentEmails.filter(email => email.trim());
      if (validEmails.length > 0) {
        await Promise.all(
          validEmails.map(email =>
            axios.post(
              `${process.env.REACT_APP_API_URL}/api/rooms/${roomId}/add-student`,
              { email },
              { headers: { Authorization: `Bearer ${token}` } }
            )
          )
        );
      }

      onRoomCreated();
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-gray-800">Create New Room</h2>
              <p className="text-gray-600 mt-2">Set up a study room for your students</p>
            </div>
            <button
              onClick={onBack}
              className="p-2 hover:bg-gray-100 rounded-full"
            >
              <X className="h-6 w-6 text-gray-600" />
            </button>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center flex-1">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full ${
                step >= 1 ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-600'
              }`}>
                {step > 1 ? <CheckCircle className="h-6 w-6" /> : '1'}
              </div>
              <div className={`flex-1 h-1 mx-2 ${step >= 2 ? 'bg-purple-600' : 'bg-gray-200'}`}></div>
            </div>
            <div className="flex items-center flex-1">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full ${
                step >= 2 ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-600'
              }`}>
                {step > 2 ? <CheckCircle className="h-6 w-6" /> : '2'}
              </div>
              <div className={`flex-1 h-1 mx-2 ${step >= 3 ? 'bg-purple-600' : 'bg-gray-200'}`}></div>
            </div>
            <div className={`flex items-center justify-center w-10 h-10 rounded-full ${
              step >= 3 ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              3
            </div>
          </div>

          <div className="flex justify-between text-sm text-gray-600 mb-8">
            <span className={step === 1 ? 'font-semibold text-purple-600' : ''}>Room Details</span>
            <span className={step === 2 ? 'font-semibold text-purple-600' : ''}>Upload Materials</span>
            <span className={step === 3 ? 'font-semibold text-purple-600' : ''}>Add Students</span>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start">
              <AlertCircle className="h-5 w-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
              <p className="text-red-800">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Step 1: Room Details */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Room Title *
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="e.g., Advanced Mathematics 101"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Room Code *
                  </label>
                  <div className="flex space-x-3">
                    <input
                      type="text"
                      name="code"
                      value={formData.code}
                      onChange={handleInputChange}
                      required
                      minLength={6}
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent uppercase"
                      placeholder="MATH101"
                    />
                    <button
                      type="button"
                      onClick={generateRoomCode}
                      className="px-6 py-3 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                    >
                      Generate
                    </button>
                  </div>
                  <p className="text-sm text-gray-500 mt-2">Students will use this code to join the room</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="Add a description for this study room..."
                  />
                </div>
              </div>
            )}

            {/* Step 2: Upload Materials */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-4">
                    Upload Study Materials (PDFs)
                  </label>
                  
                  <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-purple-400 transition-colors">
                    <input
                      type="file"
                      accept=".pdf"
                      multiple
                      onChange={handlePDFUpload}
                      className="hidden"
                      id="pdf-upload"
                    />
                    <label htmlFor="pdf-upload" className="cursor-pointer">
                      <Upload className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-700 font-medium mb-2">
                        Click to upload PDFs or drag and drop
                      </p>
                      <p className="text-sm text-gray-500">
                        PDF files only, max 10MB each
                      </p>
                    </label>
                  </div>

                  {/* Uploaded PDFs List */}
                  {pdfs.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <p className="text-sm font-medium text-gray-700">Uploaded Files ({pdfs.length})</p>
                      {pdfs.map((pdf, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between bg-purple-50 border border-purple-200 rounded-lg p-4"
                        >
                          <div className="flex items-center flex-1">
                            <FileText className="h-5 w-5 text-purple-600 mr-3" />
                            <div className="flex-1">
                              <p className="text-sm font-medium text-gray-800">{pdf.name}</p>
                              <p className="text-xs text-gray-500">
                                {(pdf.size / 1024 / 1024).toFixed(2)} MB
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePDF(index)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg ml-4"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 3: Add Students */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-medium text-gray-700">
                      Add Students (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={addEmailField}
                      className="flex items-center text-purple-600 hover:text-purple-700 text-sm"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add More
                    </button>
                  </div>

                  <div className="space-y-3">
                    {studentEmails.map((email, index) => (
                      <div key={index} className="flex items-center space-x-3">
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => handleEmailChange(index, e.target.value)}
                          placeholder="student@example.com"
                          className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        />
                        {studentEmails.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEmailField(index)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <p className="text-sm text-gray-500 mt-4">
                    Students will receive invitation emails to join this room
                  </p>
                </div>

                {/* Summary */}
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-6 mt-8">
                  <h4 className="font-semibold text-gray-800 mb-4">Room Summary</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Title:</span>
                      <span className="font-medium text-gray-800">{formData.title}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Code:</span>
                      <span className="font-medium text-gray-800">{formData.code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">PDFs:</span>
                      <span className="font-medium text-gray-800">{pdfs.length} files</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Students:</span>
                      <span className="font-medium text-gray-800">
                        {studentEmails.filter(e => e.trim()).length} invited
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex space-x-4 mt-8">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Back
                </button>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex-1 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                      Creating Room...
                    </>
                  ) : (
                    <>
                      <Save className="h-5 w-5 mr-2" />
                      Create Room
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RoomCreation;