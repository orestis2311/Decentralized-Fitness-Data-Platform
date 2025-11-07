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



export default function App() {

  const [ttlText, setTtlText] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("output.ttl");

  // map state
  const [points, setPoints] = useState([]);
  const [samples, setSamples] = useState([]);
  const [stats, setStats] = useState({});

  //login states
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  //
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



  function deleteLocalStorage(){
    window.localStorage.clear();
  }



  //the user doesnt have to be logged out if he refreshes - dont delete cookies
  useEffect(() =>{
    //step 2
    async function handleRedirectAfterLogin() {
      console.log("Checking for incoming redirect...");
      console.log("Current URL:", window.location.href);

      // Check if we're actually handling a redirect (URL has OAuth parameters)
      const urlParams = new URLSearchParams(window.location.search);
      const hasAuthParams = urlParams.has('code') || urlParams.has('state') || urlParams.has('iss');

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

        //status = user tried logging in and succeeded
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
  },[])

  // async function handleLogout() {
  //   try {
  //     console.log("Logging out...");

  //     // Logout from Solid session
  //     await getDefaultSession().logout();

  //     // Clear all Solid-related data from localStorage
  //     console.log("Clearing localStorage...");
  //     const keysToRemove = [];
  //     for (let i = 0; i < localStorage.length; i++) {
  //       const key = localStorage.key(i);
  //       if (key && (
  //         key.startsWith('solidClientAuthenticationUser') ||
  //         key.startsWith('solid') ||
  //         key.includes('oidc') ||
  //         key.includes('session')
  //       )) {
  //         keysToRemove.push(key);
  //       }
  //     }
  //     keysToRemove.forEach(key => {
  //       console.log("Removing localStorage key:", key);
  //       localStorage.removeItem(key);
  //     });

  //     // Clear ALL sessionStorage
  //     console.log("Clearing sessionStorage...");
  //     sessionStorage.clear();

  //     // Clear ALL cookies (including Pod provider cookies)
  //     console.log("Clearing all cookies...");
  //     const cookies = document.cookie.split(";");
  //     for (let i = 0; i < cookies.length; i++) {
  //       const cookie = cookies[i];
  //       const eqPos = cookie.indexOf("=");
  //       const name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
  //       // Clear for multiple domains and paths
  //       document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
  //       document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
  //       document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=." + window.location.hostname;
  //       document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=.datapod.igrant.io";
  //       console.log("Cleared cookie:", name);
  //     }

  //     // Reset state variables
  //     resetVariables();

  //     // Clear URL params
  //     window.history.replaceState({}, document.title, "/");

  //     console.log("Logout complete - page will reload to ensure clean state");

  //     // Force page reload after a short delay to ensure everything is cleared
  //     setTimeout(() => {
  //       window.location.reload();
  //     }, 500);

  //   } catch (error) {
  //     console.error("Logout error:", error);
  //     // Even if logout fails, clear local state and reload
  //     resetVariables();
  //     window.history.replaceState({}, document.title, "/");
  //     setTimeout(() => {
  //       window.location.reload();
  //     }, 500);
  //   }
  // }


  

async function handleLogout() {
  try {
    console.log("Logging out from Solid...");

    await logout();
    // Clear only apps Solid-related state
    resetVariables();
    //remove auth params from URL so refresh is clean
    window.history.replaceState({}, document.title, window.location.pathname);

    console.log("Logout complete .");
  } catch (error) {
    console.error("Logout error:", error);

    resetVariables();
  }
}



  function resetVariables(){
    setLogInStatus("000");
    setPodUrl(null);
    setWebId(null);
    setSolidFetch(null);
    //setIsLoggedIn(false);
    //setTriedLoggingIn(false);
    //setIsBusyLoggingIn(false); // I think this is unnecessary
  }

  return (
    //should be something like this i believe
    
    <div>
      {logInStatus.charAt(1) === '0' && (
        <Login />
      )}

      {logInStatus.charAt(1) !== '0' &&
      logInStatus.charAt(2) === '1' && (
        <div className="failedLogin-container">
          <p className="failedLogin-Text">Login Failed. Press reset to be allowed to login again</p>
          <button className="failedLogin-btn" onClick={resetVariables}>
            Reset
          </button>
        </div>
      )}

      {logInStatus.charAt(1) !== '0' && logInStatus.charAt(0) === '1' && (
            <div className="app-shell">
      <div className="top-grid">

        <button onClick = {handleLogout} className="logout-btn">Logout</button>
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
      )}

    </div>


    /*

          {logInStatus.charAt(1) === '0'? (
            <Login/>

          ) : (
            
            logInStatus.charAt(2)==='1' &&
            (
              <div className="failedLogin-container">
                  <p className="failedLogin-Text">Login Failed. Press reset to be allowed to login again</p>
                  <button className = "failedLogin-btn" onClick={resetVariables}>Reset</button>
              </div>
              
            )

            logInStatus.charAt(0) === '1' &&
            (
              null;
            )
          )}

    */
  



    //this is the original dashboard code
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
