// frontend/src/components/shared/Analytics.js

import React, { useEffect, useRef } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Pie } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const Analytics = ({ sessionData, type = 'session' }) => {
  if (!sessionData) {
    return (
      <div className="text-center py-8 text-gray-500">
        No analytics data available
      </div>
    );
  }

  const renderSessionAnalytics = () => {
    const { webcam_metrics, pdf_interactions, summary } = sessionData;

    // Prepare data for charts
    const timeLabels = webcam_metrics?.slice(0, 20).map((_, i) => `${i}m`) || [];
    const blinkRates = webcam_metrics?.slice(0, 20).map(m => m.blink_rate || 0) || [];
    const attentionScores = webcam_metrics?.slice(0, 20).map(m => m.attention_score || 50) || [];

    const pageVisits = {};
    pdf_interactions?.forEach(interaction => {
      if (interaction.interaction_type === 'page_change') {
        pageVisits[interaction.page_number] = (pageVisits[interaction.page_number] || 0) + 1;
      }
    });

    const pageLabels = Object.keys(pageVisits).sort((a, b) => a - b);
    const pageData = pageLabels.map(page => pageVisits[page]);

    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Engagement</p>
            <p className="text-2xl font-bold text-blue-600">
              {summary?.engagement_score || 0}%
            </p>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Presence</p>
            <p className="text-2xl font-bold text-green-600">
              {summary?.presence_percentage || 0}%
            </p>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Highlights</p>
            <p className="text-2xl font-bold text-purple-600">
              {summary?.total_highlights || 0}
            </p>
          </div>
          <div className="bg-orange-50 p-4 rounded-lg">
            <p className="text-sm text-gray-600">Pages</p>
            <p className="text-2xl font-bold text-orange-600">
              {summary?.pages_visited || 0}
            </p>
          </div>
        </div>

        {/* Attention & Blink Rate Line Chart */}
        {webcam_metrics && webcam_metrics.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Attention & Blink Rate Over Time</h3>
            <Line
              data={{
                labels: timeLabels,
                datasets: [
                  {
                    label: 'Attention Score',
                    data: attentionScores,
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4
                  },
                  {
                    label: 'Blink Rate',
                    data: blinkRates,
                    borderColor: 'rgb(239, 68, 68)',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    fill: true,
                    tension: 0.4
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'top' },
                  tooltip: { mode: 'index', intersect: false }
                },
                scales: {
                  y: { beginAtZero: true, max: 100 }
                }
              }}
              height={250}
            />
          </div>
        )}

        {/* Page Visits Bar Chart */}
        {pageLabels.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Time Per Page</h3>
            <Bar
              data={{
                labels: pageLabels.map(p => `Page ${p}`),
                datasets: [
                  {
                    label: 'Visits',
                    data: pageData,
                    backgroundColor: 'rgba(34, 197, 94, 0.7)',
                    borderColor: 'rgb(34, 197, 94)',
                    borderWidth: 1
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false }
                },
                scales: {
                  y: { beginAtZero: true }
                }
              }}
              height={250}
            />
          </div>
        )}

        {/* Posture Distribution Pie Chart */}
        {webcam_metrics && webcam_metrics.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Posture Distribution</h3>
            <div className="max-w-sm mx-auto">
              <Pie
                data={{
                  labels: ['Upright', 'Slouching', 'Leaning', 'Unknown'],
                  datasets: [
                    {
                      data: [
                        webcam_metrics.filter(m => m.posture === 'upright').length,
                        webcam_metrics.filter(m => m.posture === 'slouching').length,
                        webcam_metrics.filter(m => m.posture === 'leaning').length,
                        webcam_metrics.filter(m => m.posture === 'unknown').length
                      ],
                      backgroundColor: [
                        'rgba(34, 197, 94, 0.7)',
                        'rgba(239, 68, 68, 0.7)',
                        'rgba(251, 191, 36, 0.7)',
                        'rgba(156, 163, 175, 0.7)'
                      ],
                      borderWidth: 2,
                      borderColor: '#fff'
                    }
                  ]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'bottom' }
                  }
                }}
                height={250}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRoutineAnalytics = () => {
    const { subjects, overall_progress } = sessionData;

    return (
      <div className="space-y-6">
        {/* Overall Progress */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-4">Overall Progress</h3>
          <div className="mb-2 flex justify-between text-sm">
            <span className="text-gray-600">Completion</span>
            <span className="font-semibold">{overall_progress || 0}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
            <div
              className="bg-blue-600 h-full transition-all duration-500"
              style={{ width: `${overall_progress || 0}%` }}
            ></div>
          </div>
        </div>

        {/* Subject Progress Bars */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-4">Subject Progress</h3>
          <div className="space-y-4">
            {subjects?.map((subject, index) => (
              <div key={index}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">{subject.name}</span>
                  <span className="text-gray-600">
                    {subject.actual_hours.toFixed(1)}/{subject.target_hours}h
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-blue-600 h-full transition-all duration-500"
                    style={{ width: `${subject.progress_percentage || 0}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subject Comparison Bar Chart */}
        {subjects && subjects.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-4">Subject Comparison</h3>
            <Bar
              data={{
                labels: subjects.map(s => s.name),
                datasets: [
                  {
                    label: 'Target Hours',
                    data: subjects.map(s => s.target_hours),
                    backgroundColor: 'rgba(203, 213, 225, 0.7)',
                    borderColor: 'rgb(203, 213, 225)',
                    borderWidth: 1
                  },
                  {
                    label: 'Actual Hours',
                    data: subjects.map(s => s.actual_hours),
                    backgroundColor: 'rgba(59, 130, 246, 0.7)',
                    borderColor: 'rgb(59, 130, 246)',
                    borderWidth: 1
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'top' }
                },
                scales: {
                  y: { beginAtZero: true }
                }
              }}
              height={250}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4">
      {type === 'session' && renderSessionAnalytics()}
      {type === 'routine' && renderRoutineAnalytics()}
    </div>
  );
};

export default Analytics;