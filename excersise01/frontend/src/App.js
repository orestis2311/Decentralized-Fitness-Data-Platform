import React, { useState } from "react";
import "./App.css";
import FileUpload from "./components/fileUploadComponent/fileUpload";
import TtlSummary from "./components/TtlSummaryComponent/TtlSummary";
import TurtleDisplay from "./components/TurtleDisplay/TurtleDisplay";


export default function App() {
  const [ttlText, setTtlText] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("output.ttl");


  return (
    <div className="app-shell">
      <div className="top-grid">
            <div className="left">
              <FileUpload
                onConverted={(text) => setTtlText(text || "")}
                onBusyChange={setLoading}
                //blob link to the bottom card
                onDownloadReady={(url, name) => {
                  setDownloadUrl(url || "");
                  if (name) setDownloadName(name);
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






      <div className="bottom-row">
        <TurtleDisplay
          ttlText={ttlText}
          loading={loading}
          downloadUrl={downloadUrl}
          downloadName={downloadName}
        />
      </div>
    </div>
  );
}
