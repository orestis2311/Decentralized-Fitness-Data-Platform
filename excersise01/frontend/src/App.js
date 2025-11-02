// App.js
import React, { useState } from "react";
import "./App.css";
import FileUpload from "./components/fileUploadComponent/fileUpload";
import TtlSummary from "./components/TtlSummaryComponent/TtlSummary";
import TurtleDisplay from "./components/TurtleDisplay/TurtleDisplay";
import MapView from "./components/MapView/MapView";

export default function App() {
  const [ttlText, setTtlText] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("output.ttl");

  // map state
  const [points, setPoints] = useState([]);
  const [samples, setSamples] = useState([]);
  const [stats, setStats] = useState({});

  return (
    /*
    <div className="app-shell">
      <div className="top-grid">
        <div className="left">
          <FileUpload
            onConverted={(text) => setTtlText(text || "")}
            onBusyChange={setLoading}
            // <-- use the uploader’s real callback name
            onTurtleReady={({ ttlBlobUrl, ttlName }) => {
              setDownloadUrl(ttlBlobUrl || "");
              if (ttlName) setDownloadName(ttlName);
            }}
            onMapData={({ gps = [], samples = [], stats = {} }) => {
              setPoints(gps);
              setSamples(samples);
              setStats(stats);
            }}
          />
        </div>

        <div className="right">
          <TtlSummary
            ttlText={ttlText}
            loading={loading}
            downloadUrl={downloadUrl}
            downloadName={downloadName}
          />
        </div>
      </div>

      {points.length > 1 && (
        <div className="bottom-row">
          <MapView points={points} samples={samples} stats={stats} />
        </div>
      )}

      <div className="bottom-row">
        <TurtleDisplay
          ttlText={ttlText}
          loading={loading}
          downloadUrl={downloadUrl}
          downloadName={downloadName}
        />
      </div>
    </div>
    */
  );
  
}
