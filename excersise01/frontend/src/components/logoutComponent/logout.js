import React, { useState, useEffect } from 'react';
import {
  logout,
  handleIncomingRedirect,
  getDefaultSession,
  fetch
} from '@inrupt/solid-client-authn-browser';
import './SolidAuth.css';


const handleLogout = async () => {
    try {
      await logout();
      setIsLoggedIn(false);
      setWebId(null);
      if (onAuthChange) {
        onAuthChange(false, null, null);
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  };