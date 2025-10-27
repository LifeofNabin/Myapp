// frontend/src/components/teacher/HistoricalReport.js
import React, { useEffect, useState } from 'react';
import axios from 'axios';

const HistoricalReport = ({ room }) => {
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    fetchSessions();
  }, [room._id]);

  const fetchSessions = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/rooms/${room._id}/history`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSessions(res.data.sessions);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="bg-white shadow rounded p-4">
      <h3 className="font-semibold mb-2">Historical Sessions</h3>
      {sessions.length === 0 ? (
        <p>No past sessions</p>
      ) : (
        <table className="w-full text-left border">
          <thead>
            <tr>
              <th className="border px-2 py-1">Date</th>
              <th className="border px-2 py-1">Duration (min)</th>
              <th className="border px-2 py-1">Students Present</th>
              <th className="border px-2 py-1">PDF Uploaded</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s._id}>
                <td className="border px-2 py-1">{new Date(s.start_time).toLocaleString()}</td>
                <td className="border px-2 py-1">{s.duration}</td>
                <td className="border px-2 py-1">{s.students_present}/{s.total_students}</td>
                <td className="border px-2 py-1">{s.pdf_name || 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default HistoricalReport;
