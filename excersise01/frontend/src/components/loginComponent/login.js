import React, { useRef, useState, useCallback } from "react";
import "./login.css";
import {
  login,
  handleIncomingRedirect,
  getDefaultSession,
  fetch
} from "@inrupt/solid-client-authn-browser";

//It takes a couple of seconds to redirect so use a spinning thing
//to ket the user name his button cllick did do something
const Login = () => {

    const [busyLoggingIn, setBusyLoggingIn] = useState(false);

    function deleteLocalStorage(){
        window.localStorage.clear();
    }

    //delete All cookies
    function deleteAllCookies() {
        document.cookie.split(';').forEach(cookie => {
            const eqPos = cookie.indexOf('=');
            const name = eqPos > -1 ? cookie.substring(0, eqPos) : cookie;
            document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT';
        });
    }

    
    //delets cookies of the localHost
    function deleteLoginCookie(){
        document.cookie = "nssidp.sid = blablabla; Max-Age = -1; path = /;";
    }

    //step 1
    function loginToPod() {

            
        return login({
            
            oidcIssuer: "https://datapod.igrant.io",
            redirectUrl: new URL("/", window.location.href).toString(),
            clientName: "excersise02group01",
              prompt: "login",   // force UI
             maxAge: 0,         // demand immediate re-auth         
        });
    }
    

    /*
    //we call this in App.js
    //step 2
    async function handleRedirectAfterLogin() {
        await handleIncomingRedirect(); 
        const session = getDefaultSession();
        if (session.info.isLoggedIn) {
            
            console.log(session.info.webId);
            // Enable Read button to read Pod URL
            //buttonRead.removeAttribute("disabled");
        }
    }
    */

    return (
        <div className="login-container">
            <p className="login-Text">Press Login to be redirected to inrupt</p>
            <button className = "login-btn" onClick={loginToPod}>Login</button>
        </div>

    );

};

export default Login;