import React, { useMemo } from "react";
import "../Dashboard/Dashboard.css";

export default function Dashboard() {
  // same type of data structure as RecentActivities
  const activities = [
    {
      id: "run-2025-04-17-1.ttl",
      type: "Running",
      title: "Evening Run",
      createdAt: "2025-04-17T18:00:00Z",
      distanceMeters: 5100,
      durationSeconds: 1500,
      avgHeartRate: 135.4
    },
    {
      id: "ride-2025-04-15-1.ttl",
      type: "Cycling",
      title: "Morning Ride",
      createdAt: "2025-04-15T10:00:00Z",
      distanceMeters: 15080,
      durationSeconds: 2535,
      avgHeartRate: 150.0
    },
    {
      id: "run-2025-04-12-1.ttl",
      type: "Running",
      title: "Long Run",
      createdAt: "2025-04-12T09:30:00Z",
      distanceMeters: 12000,
      durationSeconds: 4200,
      avgHeartRate: 142.2
    }
  ];

  // aggregate stats
  const stats = useMemo(() => {
    const totalWorkouts = activities.length;

    const totalDistanceKm = activities
      .reduce((sum, a) => sum + a.distanceMeters / 1000, 0)
      .toFixed(2);

    const totalDurationMin = (
      activities.reduce((sum, a) => sum + a.durationSeconds, 0) / 60
    ).toFixed(1);

    const avgHeartRateOverall = (
      activities.reduce((sum, a) => sum + a.avgHeartRate, 0) /
      activities.length
    ).toFixed(1);

    const countsByType = {};
    for (const a of activities) {
      countsByType[a.type] = (countsByType[a.type] || 0) + 1;
    }

    return {
      totalWorkouts,
      totalDistanceKm,
      totalDurationMin,
      avgHeartRateOverall,
      countsByType
    };
  }, [activities]);

  return (
    <div className="dashboard-layout">
      <h2>Your Activity Summary</h2>
      <p className="hint">
        Aggregated from your recent activities.
        (In final version this will come from your Solid Pod.)
      </p>

      <div className="cards-row">
        <div className="stat-card">
          <div className="stat-label">Total Workouts</div>
          <div className="stat-value">{stats.totalWorkouts}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Total Distance</div>
          <div className="stat-value">{stats.totalDistanceKm} km</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Total Time</div>
          <div className="stat-value">{stats.totalDurationMin} min</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Avg Heart Rate</div>
          <div className="stat-value">{stats.avgHeartRateOverall} bpm</div>
        </div>
      </div>

      <div className="types-section">
        <h3>Workouts by Type</h3>
        <ul className="type-list">
          {Object.entries(stats.countsByType).map(([type, count]) => (
            <li key={type}>
              <strong>{type}:</strong> {count}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
