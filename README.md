# OwnYourFit

A fitness tracking web application that leverages Solid Pods for decentralized data storage. OwnYourFit allows you to upload fitness activity files, track achievements, connect with friends, and maintain full control over your personal fitness data.

## Overview

OwnYourFit combines modern web technologies with decentralized data principles. Your fitness data stays in your personal Solid Pod, giving you complete ownership and control. Share activities and achievements with friends while maintaining privacy through granular access controls.

## Core Features

### Activity Management

**File Upload and Conversion**
- Upload fitness activity files in TCX format
- Automatic conversion to RDF/Turtle format for semantic web compatibility
- Extraction of comprehensive metrics including GPS coordinates, heart rate, power output, distance, and duration
- Real-time upload progress tracking
- Automatic storage in your Solid Pod at `/private/fitness/`

**Activity Viewing**
- Browse all your activities in a clean, organized list
- View detailed information for each activity including route maps, statistics, and sensor data
- Interactive map visualization showing your activity routes


**Activity Details**
Each activity displays:
- Activity type and title
- Date and time
- Total distance and duration
- Heart rate data (average and maximum)
- Power output metrics
- GPS route visualization on an interactive map
- Detailed sensor readings throughout the activity

### Dashboard and Insights

**Statistics Overview**
- Total number of workouts
- Cumulative distance across all activities
- Total training duration
- Average heart rate analysis
- Activity breakdown by type (running, cycling, swimming, etc.)
- Visual statistics cards with hover effects

**Performance Tracking**
- Monitor your progress over time
- Compare different activity types
- Identify training patterns and trends

### Achievements System

**Track Your Milestones**
The achievements system recognizes your fitness accomplishments across multiple categories:

**Distance Achievements**
- Half Marathon Finisher - Complete 21km in one run
- Marathon Finisher - Complete a full marathon (42.2km)
- 100km Month - Cover 100km in a single month

**Workout Achievements**
- First Five - Complete 5 workouts

**Variety Achievements**
- Multi-Sport Athlete - Complete running, cycling, and swimming activities

**Achievement Features**
- View all available achievements and your progress toward unlocking them
- See when you unlocked each achievement
- Progress bars showing how close you are to locked achievements
- Filter achievements by month to see specific time period accomplishments
- Monthly statistics showing distance and duration for selected periods

### Social Features

**Friends Management**
- Add friends using their WebID or username
- Automatic mutual friend detection
- Grant and manage access permissions to your fitness data
- View pending friend requests
- See confirmed friends with activity access status

**Friends' Activities**
- Browse recent activities from your confirmed friends
- View detailed activity information for mutual friends
- Expandable activity cards showing routes and statistics
- Real-time updates when friends complete new activities

**Friends' Achievements**
- See what achievements your friends have unlocked
- View unlock dates for each achievement
- Organized display by friend with achievement counts

**Privacy Controls**
- Granular access control for sharing fitness data
- Mutual friendship requirement for activity viewing
- Separate permissions for `/private/fitness/` access
- Complete control over who can see your information

### Leaderboard

- Compare your performance with friends
- Rankings based on various metrics
- Friendly competition to motivate your fitness journey

### Data Visualization

**Interactive Maps**
- Route visualization using Leaflet mapping library
- GPS coordinate plotting for outdoor activities
- Zoom and pan controls
- Route highlighting and waypoint markers

**Activity Cards**
- Clean, card-based interface for browsing activities
- Hover effects and smooth transitions
- Color-coded activity type badges
- Quick access to detailed views

## Technology Stack

### Frontend
- **React** - UI framework 
- **Leaflet** - Interactive map visualization for activity routes
- **@inrupt/solid-client** - Library for Solid Pod data operations
- **@inrupt/solid-client-authn-browser** - WebID authentication and session management
- **CSS** - Custom styling with white and blue theme, no gradients

### Backend
- **Node.js** - JavaScript runtime environment
- **Express** - Web server framework
- **Multer** - Middleware for handling file uploads
- **xml2js** - XML parsing for TCX files
- **rdflib** - RDF graph manipulation and serialization
- **Custom TCX Converter** - Conversion from TCX to RDF/Turtle

### Data Storage
- **Solid Pods** - Decentralized personal data storage
- **RDF/Turtle Format** - Semantic web standard for structured data
- **Private Storage** - All fitness data stored in `/private/fitness/`
- **Index Management** - Automatic index.ttl maintenance for efficient querying



## Installation and Setup

### Prerequisites
- Node.js 
- npm or yarn package manager
- A Solid Pod account

### Installation Steps

1. **Install Backend Dependencies**
```bash
cd excersise01/backend
npm install
```

2. **Install Frontend Dependencies**
```bash
cd excersise01/frontend
npm install
```

### Running the Application

1. **Start the Backend Server**
```bash
cd excersise01/backend
npm start
```
The backend runs on `http://localhost:3001`

2. **Start the Frontend Server**
```bash
cd excersise01/frontend
npm start
```
The application opens in your browser at `http://localhost:3000`

## Getting Started

### Create a Solid Pod

If you don't have a Solid Pod yet:

1. Visit [https://datapod.igrant.io]
2. Click "Sign Up" or "Register"
3. Choose a username (e.g., `yourname`)
4. Create a secure password
5. Complete the registration process
6. Your Pod URL will be: `https://yourname.datapod.igrant.io`

### Login to OwnYourFit

1. Open the application at `http://localhost:3000`
2. Click the "Login" button
3. You'll be redirected to your Solid Pod provider
4. Enter your credentials and authorize the application
5. You'll be redirected back to OwnYourFit

### Upload Your First Activity

1. Navigate to the Insights tab
2. Click "Select file" or drag and drop a TCX file
3. Wait for the conversion and upload to complete
4. View your activity in the Recent Activities list
5. Click on the activity to see detailed information and route map

### Add Friends

1. Go to the Friends tab
2. Enter a friend's username or full WebID
3. Click "Add Friend"
4. Grant access to your `/private/fitness/` folder
5. Wait for your friend to add you back for mutual connection
6. Once mutual, you can view each other's activities and achievements

### Track Achievements

1. Navigate to the Achievements tab
2. View all available achievements and your progress
3. See which achievements you've unlocked and when
4. Use the monthly filter to view statistics for specific periods
5. Scroll down to see your friends' unlocked achievements

## Data Privacy and Security

**Your Data, Your Control**
- All fitness data is stored in your personal Solid Pod
- You maintain complete ownership of your information
- No data is stored on application servers
- You control who has access to your activities

**Access Management**
- Granular permission controls for each friend
- Separate read/write permissions
- Revoke access at any time through your Pod settings
- Mutual friendship required for activity sharing

**Data Format**
- Standard RDF/Turtle format for interoperability
- Semantic web compatible for future applications
- Portable data that can be used with other Solid apps


## Technical Notes

### TCX to RDF Conversion

The converter extracts and maps:
- Activity metadata (type, date, creator)
- GPS coordinates (latitude/longitude)
- Heart rate data (average, maximum, per trackpoint)
- Power output metrics
- Distance and duration calculations
- Sensor data for each trackpoint

### Index File Management

The `index.ttl` file maintains:
- References to all activity files
- Individual activity metadata
- Aggregate statistics
- Last update timestamp
- Automatic updates after each upload




