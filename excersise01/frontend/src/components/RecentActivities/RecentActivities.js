import React, { useState } from "react";
import "../RecentActivities/RecentActivities.css";

import MapView from "../MapView/MapView";
import TurtleDisplay from "../TurtleDisplay/TurtleDisplay";

export default function RecentActivities() {

  //fake data
  //TODO: replace data with real data from Solid Pod
  const [activities] = useState([
    {
      id: "run-2025-04-17-1.ttl",
      type: "Running",
      title: "Evening Run",
      createdAt: "2025-04-17T18:00:00Z",
      distanceMeters: 5100,
      durationSeconds: 1500,
      avgHeartRate: 135.4,
      points: [
        { lat: 50.7753, lon: 6.0839, time: "2025-04-17T18:00:00Z", hr: 140 },
        { lat: 50.7758, lon: 6.0842, time: "2025-04-17T18:01:00Z", hr: 142 },
        { lat: 50.7762, lon: 6.0851, time: "2025-04-17T18:02:00Z", hr: 138 }
      ],
      ttlText: "@prefix fit: <http://example.org/fitness#> .\n# ... RDF for Evening Run ...\n"
    },
    {
      id: "ride-2025-04-15-1.ttl",
      type: "Cycling",
      title: "Morning Ride",
      createdAt: "2025-04-15T10:00:00Z",
      distanceMeters: 15080,
      durationSeconds: 2535,
      avgHeartRate: 150.0,
      points: [
        { lat: 50.7761, lon: 6.0821, time: "2025-04-15T10:00:00Z", hr: 148 },
        { lat: 50.7765, lon: 6.0815, time: "2025-04-15T10:01:00Z", hr: 151 },
        { lat: 50.7770, lon: 6.0809, time: "2025-04-15T10:02:00Z", hr: 153 }
      ],
      ttlText: "@prefix fit: <http://example.org/fitness#> .\n# ... RDF for Morning Ride ...\n"
    }
  ]);

  const [selectedId, setSelectedId] = useState(null);
  const selectedActivity = activities.find(a => a.id === selectedId) || null;

  function formatDuration(secondsTotal) {
    if (secondsTotal == null) return "-";
    const h = Math.floor(secondsTotal / 3600);
    const m = Math.floor((secondsTotal % 3600) / 60);
    const s = secondsTotal % 60;
    return h ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
  }
  function metersToKm(m) {
    if (m == null) return "-";
    return (m / 1000).toFixed(2) + " km";
  }

  return (
    <div className="recent-activities-layout">
      {/* LEFT: list */}
      <div className="activities-list-card">
        <h2>Recent Activities</h2>
        <p className="hint">Select one to view details</p>

        <table className="activities-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Title</th>
              <th>Type</th>
              <th>Distance</th>
              <th>Duration</th>
              <th>Avg HR</th>
            </tr>
          </thead>
          <tbody>
            {activities.map((act) => (
              <tr
                key={act.id}
                className={act.id === selectedId ? "activity-row selected" : "activity-row"}
                onClick={() => setSelectedId(act.id)}
              >
                <td>{new Date(act.createdAt).toLocaleString()}</td>
                <td>{act.title}</td>
                <td>{act.type}</td>
                <td>{metersToKm(act.distanceMeters)}</td>
                <td>{formatDuration(act.durationSeconds)}</td>
                <td>{Math.round(act.avgHeartRate)} bpm</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* RIGHT: details */}
      <div className="activity-detail-card">
        {selectedActivity ? (
          <>
            <h3>{selectedActivity.title}</h3>
            <p className="sub">
              {selectedActivity.type} •{" "}
              {new Date(selectedActivity.createdAt).toLocaleString()}
            </p>

            {/* simple summary panel (no TtlSummary misuse) */}
            <div className="mini-summary">
              <div><strong>Distance:</strong> {metersToKm(selectedActivity.distanceMeters)}</div>
              <div><strong>Duration:</strong> {formatDuration(selectedActivity.durationSeconds)}</div>
              <div><strong>Avg HR:</strong> {Math.round(selectedActivity.avgHeartRate)} bpm</div>
            </div>

            {/* map */}
            <div className="map-wrapper">
              <MapView points={selectedActivity.points} />
            </div>

            {/* raw ttl viewer */}
            <div className="ttl-wrapper">
              <h4>RDF / Turtle</h4>
              <TurtleDisplay ttlText={selectedActivity.ttlText} />
            </div>
          </>
        ) : (
          <div className="placeholder-box">
            <p>Select an activity from the list to view details.</p>
          </div>
        )}
      </div>
    </div>
  );
}
