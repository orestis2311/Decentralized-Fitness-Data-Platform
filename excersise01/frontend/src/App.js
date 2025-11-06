// App.js
import React, { useEffect, useState } from "react";
import "./App.css";
import FileUpload from "./components/fileUploadComponent/fileUpload";
import TtlSummary from "./components/TtlSummaryComponent/TtlSummary";
import TurtleDisplay from "./components/TurtleDisplay/TurtleDisplay";
import MapView from "./components/MapView/MapView";
import Login from "./components/loginComponent/login";
import { logout } from "@inrupt/solid-client-authn-browser";
//import Login from "./components/loginComponent/Login";
import {
  handleIncomingRedirect,
  getDefaultSession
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



  function deleteLocalStorage(){
    window.localStorage.clear();
  }



  //the user doesnt have to be logged out if he refreshes - dont delete cookies
  useEffect(() =>{
    //step 2
    async function handleRedirectAfterLogin() {

    console.log(logInStatus);
      await handleIncomingRedirect();
        const session = getDefaultSession();
        if (session.info.isLoggedIn) {
            
            //status = user tried logging in and succeeded
            setLogInStatus("110");
        }
        else{
            setLogInStatus("101");


        }

    }
    handleRedirectAfterLogin();
    console.log(logInStatus);

  },[])

  async function handleLogout() {
  await getDefaultSession().logout(); // local sign-out only
  resetVariables();                   // sets 000 
  // remove any auth query params so the app doesn't try to rehandle an old redirect
  window.history.replaceState({}, document.title, "/");
}



  function resetVariables(){
    setLogInStatus("000");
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
