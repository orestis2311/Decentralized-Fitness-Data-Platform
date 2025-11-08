// App.js
import React, { useEffect, useState } from "react";
import "./App.css";
import FileUpload from "./components/fileUploadComponent/fileUpload";
import TtlSummary from "./components/TtlSummaryComponent/TtlSummary";
import TurtleDisplay from "./components/TurtleDisplay/TurtleDisplay";
import MapView from "./components/MapView/MapView";
import Login from "./components/loginComponent/login";
import PodStorage from "./services/PodStorage";
import { logout } from "@inrupt/solid-client-authn-browser";
//import Login from "./components/loginComponent/Login";
import {
  handleIncomingRedirect,
  getDefaultSession,
} from "@inrupt/solid-client-authn-browser";

// components & loader (for insights page)
import RecentActivities from "./components/RecentActivities/RecentActivities";
import Dashboard from "./components/Dashboard/Dashboard";
import { loadActivitiesFromPod } from "./services/Activities";

export default function App() {
  const [ttlText, setTtlText] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("output.ttl");

  // map state
  const [points, setPoints] = useState([]);
  const [samples, setSamples] = useState([]);
  const [stats, setStats] = useState({});

  // login states
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // which activity is selected on the insights page
  const [selectedActivity, setSelectedActivity] = useState(null);

  /*
    Bit 1 = isLoggedIn
    Bit 2 = triedLogginIn
    Bit 3 = failedToLogIn

    000 = user is logged out, user didnt try to log in, user didnt fail to login
    100 = user tried to login
  */
  const [logInStatus, setLogInStatus] = useState("000");

  const [isBusyLoggingIn, setIsBusyLoggingIn] = useState(false);

  // Solid Pod state
  const [podUrl, setPodUrl] = useState(null);
  const [webId, setWebId] = useState(null);
  const [solidFetch, setSolidFetch] = useState(null);

  // activities + tiny hash router
  const [activities, setActivities] = useState([]);
  const [route, setRoute] = useState(() => window.location.hash || "#/upload"); // "#/upload" | "#/insights"

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash || "#/upload");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function deleteLocalStorage() {
    window.localStorage.clear();
  }

  // the user doesnt have to be logged out if he refreshes - dont delete cookies
  useEffect(() => {
    // step 2
    async function handleRedirectAfterLogin() {
      console.log("Checking for incoming redirect...");
      console.log("Current URL:", window.location.href);

      // Check if we're actually handling a redirect (URL has OAuth parameters)
      const urlParams = new URLSearchParams(window.location.search);
      const hasAuthParams =
        urlParams.has("code") || urlParams.has("state") || urlParams.has("iss");

      console.log("Has auth params:", hasAuthParams);

      await handleIncomingRedirect();
      const session = getDefaultSession();

      console.log("Session info after handleIncomingRedirect:");
      console.log("  - isLoggedIn:", session.info.isLoggedIn);
      console.log("  - webId:", session.info.webId);

      if (session.info.isLoggedIn) {
        console.log("User is logged in with WebID:", session.info.webId);

        // Set Solid session details
        setWebId(session.info.webId);
        setSolidFetch(() => session.fetch);

        // Get Pod URL
        try {
          const url = await PodStorage.getPodUrl(session.info.webId, session.fetch);
          setPodUrl(url);
          console.log("Pod URL:", url);
        } catch (error) {
          console.error("Error getting Pod URL:", error);
        }

        // status = user tried logging in and succeeded
        setLogInStatus("110");
      } else if (hasAuthParams) {
        // Only set failed status if we were actually trying to handle a redirect
        console.log("Login redirect failed");
        setLogInStatus("101");
      } else {
        console.log("No active session, no auth params - showing login screen");
      }
      // else: No auth params, user just loaded the page - keep status at "000"
    }
    handleRedirectAfterLogin();
  }, []);

  // load activities once podUrl & solidFetch are ready
  useEffect(() => {
    if (!podUrl || !solidFetch) return;
    (async () => {
      try {
        const list = await loadActivitiesFromPod({ podUrl, solidFetch });
        setActivities(Array.isArray(list) ? list : []);
      } catch (e) {
        console.warn("Failed to load activities from Pod:", e);
        setActivities([]);
      }
    })();
  }, [podUrl, solidFetch]);

  async function handleLogout() {
    try {
      console.log("Logging out from Solid...");

      await logout();
      // Clear only apps Solid-related state
      resetVariables();
      // remove auth params from URL so refresh is clean
      window.history.replaceState({}, document.title, window.location.pathname);

      console.log("Logout complete .");
    } catch (error) {
      console.error("Logout error:", error);

      resetVariables();
    }
  }

  function resetVariables() {
    setLogInStatus("000");
    setPodUrl(null);
    setWebId(null);
    setSolidFetch(null);
    //setIsLoggedIn(false);
    //setTriedLoggingIn(false);
    //setIsBusyLoggingIn(false); // I think this is unnecessary
  }

  return (
    <div>
      {logInStatus.charAt(1) === "0" && <Login />}

      {logInStatus.charAt(1) !== "0" && logInStatus.charAt(2) === "1" && (
        <div className="failedLogin-container">
          <p className="failedLogin-Text">
            Login Failed. Press reset to be allowed to login again
          </p>
          <button className="failedLogin-btn" onClick={resetVariables}>
            Reset
          </button>
        </div>
      )}

      {logInStatus.charAt(1) !== "0" && logInStatus.charAt(0) === "1" && (
        <div>
          {/* tiny nav to switch page via hash (no dependency) */}
          <div
            className="top-mini-nav"
            style={{ display: "flex", gap: 8, margin: "8px 0" }}
          >
            <button onClick={() => (window.location.hash = "#/upload")}>
              Upload
            </button>
            <button onClick={() => (window.location.hash = "#/insights")}>
              Insights
            </button>
          </div>

          {/* UPLOAD PAGE (existing UI) — just hidden when on insights */}
          <div style={{ display: route === "#/insights" ? "none" : "block" }}>
            <div className="app-shell">
              <div className="top-grid">
                <button onClick={handleLogout} className="logout-btn">
                  Logout
                </button>
                <div className="left">
                  <FileUpload
                    onConverted={(text) => setTtlText(text || "")}
                    onBusyChange={setLoading}
                    onTurtleReady={({ ttlBlobUrl, ttlName }) => {
                      setDownloadUrl(ttlBlobUrl || "");
                      if (ttlName) setDownloadName(ttlName);
                    }}
                    onMapData={({ gps = [], samples = [], stats = {} }) => {
                      setPoints(gps);
                      setSamples(samples);
                      setStats(stats);
                    }}
                    podUrl={podUrl}
                    webId={webId}
                    solidFetch={solidFetch}
                    onPodError={(error) => console.error("Pod upload error:", error)}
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
          </div>

          {/* INSIGHTS PAGE (RecentActivities + Dashboard) */}
          <div style={{ display: route === "#/insights" ? "block" : "none" }}>
            <button onClick={handleLogout} className="logout-btn">
              Logout
            </button>
            
            {/* Two-column Insights layout */}
            <div className="insights-container">
              {/* Left column = list */}
              <section className="left-col">
                <div className="card">
                  <RecentActivities
                    activities={activities}
                    onOpenActivity={(act) => {
                      if (!act) return;
                      setSelectedActivity(act);
                      setPoints(act.points || []);
                      setSamples([]);
                      setStats({
                        distanceMeters: act.distanceMeters || 0,
                        durationSeconds: act.durationSeconds || 0,
                        avgHeartRate: act.avgHeartRate ?? null,
                      });
                      setTtlText(act.ttlText || "");
                    }}
                  />
                </div>
              </section>

              {/* Right column = details */}
              <section className="right-col">
                <div className="card">
                  {selectedActivity ? (
                    <>
                      <div className="detail-header">
                        <h2 className="card-title">
                          {selectedActivity.title ||
                            selectedActivity.type ||
                            "Activity"}
                        </h2>
                        <div className="detail-meta">
                          <span>{selectedActivity.type || "—"}</span>
                          <span>
                            ·{" "}
                            {new Date(
                              selectedActivity.createdAt
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {points.length > 1 && (
                        <div className="map-wrap">
                          <MapView
                            points={points}
                            samples={samples}
                            stats={stats}
                          />
                        </div>
                      )}

                      {ttlText && (
                        <div className="ttl-wrap">
                          <TurtleDisplay
                            ttlText={ttlText}
                            loading={false}
                            downloadUrl=""
                            downloadName={
                              selectedActivity?.id || "selected.ttl"
                            }
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="detail-header">
                      <p className="detail-meta">Select an activity from the list to view details</p>
                    </div>
                  )}

                  <h2 className="card-title" style={{ marginTop: 16 }}>
                    Dashboard
                  </h2>
                  <Dashboard activities={activities} />
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}