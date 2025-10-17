# Group 1 — Fitness ➜ RDF/Turtle Converter

This project (Data Ecosystems Lab, WS25/26) converts fitness tracking data (**TCX files**) into **RDF** using the provided ontology (`ontology.ttl`) and exports it as **Turtle (`.ttl`)**.  
A simple **web application** allows uploading a TCX file, displays summary statistics, and provides the resulting Turtle file for download.

---

## ✨ Features
- **Ontology alignment** (namespace `http://example.org/fitness#`):
  - Classes: `fit:Activity`, `fit:Running`, `fit:Cycling`, `fit:Swimming`, `fit:Trackpoint`, `fit:SensorData`, `fit:Device`, `foaf:Person`
  - Object properties: `fit:hasTrackpoint`, `fit:hasSensorData`, `fit:recordedBy`, `fit:performedBy`
  - Data properties: `fit:timestamp`, `fit:latitude`, `fit:longitude`, `fit:heartRate`, `fit:powerOutput`, `fit:averageHeartRate`, `fit:maxHeartRate`, `fit:duration`, `fit:totalDistance`, `fit:totalPowerOutput`

- **Extracted data**
  - Activity: duration, average/max HR, total distance, total power
  - Trackpoint: timestamp, HR, GPS (lat/lon), power

- **Web application**
  - Upload `.tcx` file
  - View activity statistics
  - Download generated Turtle file

---

## 🗂️ Project Structure
```
DataEcosystemsLab/
├─ server.js         # Web app (Express + Multer)
├─ tcx2ttl.js        # CLI converter (TCX ➜ TTL)
├─ ontology.ttl      # Provided ontology
├─ running.tcx       # Example input file
├─ package.json
└─ public/
   ├─ index.html     # Web frontend (Group 1 branding)
   └─ ttl/           # Folder for generated Turtle files
```

---

## ✅ Requirements Coverage
- **Accepts at least one fitness file format** → TCX ✔  
- **Parses file & extracts activity + trackpoint data** → duration, HR, power, GPS, timestamp ✔  
- **Builds links between instances** → `hasTrackpoint`, `hasSensorData`, `performedBy`, `recordedBy` ✔  
- **Creates Turtle file** → generated in `/public/ttl/` ✔  
- **Displays extracted data to user** → stats shown in web UI ✔  
- **Provides Turtle file for download** → download link ✔  

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (LTS) and npm

### Install
```bash
After cloning the repository, install dependencies with:

npm install
```

### Run the Web App
```bash
node server.js
# or
npm start
```
