import React, { useRef, useState, useCallback } from "react";
import "./login.css";

const login = () => {

    function handleLoginClick(){

    }

    return (
        <div className="login-container">
            <p className="login-Text">Press Login to be redirected to inrupt</p>
            <button className = "login-btn" onClick={handleLoginClick}>Login</button>
        </div>



    );

};

export default login;