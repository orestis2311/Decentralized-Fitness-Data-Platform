// server.js — minimal web app: upload TCX -> stats + TTL download
const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const xml2js = require("xml2js");
const $rdf = require("rdflib");

const app = express();
const upload = multer({ dest: "uploads/" });

// serve the static frontend + generated TTL files
app.use(express.static("public"));

/* ===== Ontology namespaces (exactly your ontology.ttl) ===== */
const FIT  = $rdf.Namespace("http://example.org/fitness#");
const RDF  = $rdf.Namespace("http://www.w3.org/1999/02/22-rdf-syntax-ns#");
const XSD  = $rdf.Namespace("http://www.w3.org/2001/XMLSchema#");
const FOAF = $rdf.Namespace("http://xmlns.com/foaf/0.1/");

/* ===== Helpers ===== */
const iso = s => new Date(s).toISOString();
function toXsdDuration(seconds) {
  seconds = Math.max(0, Math.round(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  let result = 'PT';
  if (h > 0) result += h + 'H';
  if (m > 0) result += m + 'M';
  if (s > 0 || (h === 0 && m === 0)) result += s + 'S';
  return result;
}
function findWatts(extensions) {
  // Handle Garmin TCX extensions with namespace variations
  if (!extensions || !Array.isArray(extensions)) return null;
  
  const ext = extensions[0];
  if (!ext) return null;
  
  // Try different possible paths for watts data
  // Path 1: ns3:TPX (most common Garmin format)
  if (ext.TPX && Array.isArray(ext.TPX)) {
    const tpx = ext.TPX[0];
    if (tpx && tpx.Watts) {
      const watts = Array.isArray(tpx.Watts) ? tpx.Watts[0] : tpx.Watts;
      const val = Number(watts);
      if (Number.isFinite(val)) return val;
    }
  }
  
  // Path 2: Check for ns3:TPX with namespace preserved
  for (const key of Object.keys(ext)) {
    if (key.includes('TPX')) {
      const tpxArray = ext[key];
      if (Array.isArray(tpxArray) && tpxArray[0]) {
        const tpx = tpxArray[0];
        // Look for Watts with or without namespace
        for (const wKey of Object.keys(tpx)) {
          if (wKey.includes('Watts')) {
            const watts = Array.isArray(tpx[wKey]) ? tpx[wKey][0] : tpx[wKey];
            const val = Number(watts);
            if (Number.isFinite(val)) return val;
          }
        }
      }
    }
  }
  
  return null;
}

/* ===== Core converter (buffer -> {ttl, stats, gpsData}) ===== */
async function convertTcx(buffer) {
  const tcx = await new Promise((resolve, reject) =>
    xml2js.parseString(buffer, { explicitArray: true }, (e, r) => (e ? reject(e) : resolve(r)))
  );

  const g = $rdf.graph();

  // Extract
  const db  = tcx.TrainingCenterDatabase;
  const act = db?.Activities?.[0]?.Activity?.[0];
  if (!act) throw new Error("No <Activity> in TCX.");

  const sport = act.$?.Sport || "Activity";
  const laps  = act.Lap || [];
  const tps   = laps.flatMap(l => (l.Track || []).flatMap(t => t.Trackpoint || []));

  // Duration - prefer lap TotalTimeSeconds, fallback to time difference
  let durationSec = laps.reduce((sum, lap) => {
    const lapTime = Number(lap.TotalTimeSeconds?.[0]);
    return sum + (Number.isFinite(lapTime) ? lapTime : 0);
  }, 0);

  if (!durationSec && tps.length > 1) {
    const times = tps.map(tp => tp.Time?.[0]).filter(Boolean).map(t => new Date(t));
    const start = times[0], end = times[times.length - 1];
    if (start && end) durationSec = (end - start) / 1000;
  }

  // Heart Rate - prefer lap summary values
  let avgHR = null, maxHR = null;
  
  // Try to get from lap summary first
  if (laps.length > 0) {
    const lapAvgValues = laps
      .map(l => Number(l.AverageHeartRateBpm?.[0]?.Value?.[0]))
      .filter(Number.isFinite);
    const lapMaxValues = laps
      .map(l => Number(l.MaximumHeartRateBpm?.[0]?.Value?.[0]))
      .filter(Number.isFinite);
    
    if (lapAvgValues.length > 0) {
      avgHR = Math.round(lapAvgValues.reduce((a,b)=>a+b,0) / lapAvgValues.length);
    }
    if (lapMaxValues.length > 0) {
      maxHR = Math.max(...lapMaxValues);
    }
  }

  // Fallback to trackpoint HR if lap summary not available
  if (avgHR === null || maxHR === null) {
    const hrVals = tps.map(tp => Number(tp.HeartRateBpm?.[0]?.Value?.[0])).filter(Number.isFinite);
    if (hrVals.length > 0) {
      if (avgHR === null) avgHR = Math.round(hrVals.reduce((a,b)=>a+b,0) / hrVals.length);
      if (maxHR === null) maxHR = Math.max(...hrVals);
    }
  }

  // Distance - sum from laps
  const totalDistance = laps
    .map(l => Number(l.DistanceMeters?.[0]))
    .filter(Number.isFinite)
    .reduce((a,b)=>a+b, 0) || null;

  // Power - calculate average power (not sum)
  const watts = [];
  for (const tp of tps) {
    const w = findWatts(tp.Extensions);
    if (Number.isFinite(w)) watts.push(w);
  }
  
  // Debug: show extensions structure
  if (watts.length === 0 && tps.length > 0) {
    console.log('DEBUG: Extensions structure:', JSON.stringify(tps[0].Extensions, null, 2));
  }
  
  const avgPower = watts.length > 0 ? Math.round(watts.reduce((a,b)=>a+b,0) / watts.length) : null;
  
  console.log('Power values found:', watts.length > 100 ? `[${watts.slice(0, 10).join(', ')}, ... ${watts.length - 10} more items]` : watts);
  console.log('Average power:', avgPower);

  // GPS data for map
  const gpsData = tps
    .map(tp => {
      const pos = tp.Position?.[0];
      const lat = Number(pos?.LatitudeDegrees?.[0]);
      const lon = Number(pos?.LongitudeDegrees?.[0]);
      return (Number.isFinite(lat) && Number.isFinite(lon)) ? [lat, lon] : null;
    })
    .filter(Boolean);

  // Detailed trackpoint data for map popups
  const trackpointDetails = tps
    .map(tp => {
      const pos = tp.Position?.[0];
      const lat = Number(pos?.LatitudeDegrees?.[0]);
      const lon = Number(pos?.LongitudeDegrees?.[0]);
      
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      
      const alt = Number(tp.AltitudeMeters?.[0]);
      const hr = Number(tp.HeartRateBpm?.[0]?.Value?.[0]);
      const power = findWatts(tp.Extensions);
      
      return {
        lat,
        lon,
        time: tp.Time?.[0] || null,
        altitude: Number.isFinite(alt) ? alt : null,
        heartRate: Number.isFinite(hr) ? hr : null,
        power: Number.isFinite(power) ? power : null
      };
    })
    .filter(Boolean);

  // RDF graph
  const activity = FIT("activity1");
  g.add(activity, RDF("type"), FIT(sport));
  const person = FIT("athlete1");
  g.add(person, RDF("type"), FOAF("Person"));
  g.add(activity, FIT("performedBy"), person);

  if (durationSec)          g.add(activity, FIT("duration"),          $rdf.literal(toXsdDuration(durationSec), null, XSD("duration")));
  if (avgHR !== null)       g.add(activity, FIT("averageHeartRate"),  $rdf.literal(String(avgHR), null, XSD("integer")));
  if (maxHR !== null)       g.add(activity, FIT("maxHeartRate"),      $rdf.literal(String(maxHR), null, XSD("integer")));
  if (totalDistance!==null) g.add(activity, FIT("totalDistance"),     $rdf.literal(String(totalDistance), null, XSD("decimal")));
  if (avgPower !== null)    g.add(activity, FIT("averagePowerOutput"), $rdf.literal(String(avgPower), null, XSD("decimal")));

  const device = FIT("device1");
  g.add(device, RDF("type"), FIT("Device"));

  tps.forEach((tp, i) => {
    const tpNode = FIT(`tp${i+1}`);
    const sdNode = FIT(`sd${i+1}`);
    g.add(activity, FIT("hasTrackpoint"), tpNode);
    g.add(tpNode,   RDF("type"), FIT("Trackpoint"));
    g.add(tpNode,   FIT("recordedBy"), device);
    g.add(tpNode,   FIT("hasSensorData"), sdNode);
    g.add(sdNode,   RDF("type"), FIT("SensorData"));

    const t = tp.Time?.[0];
    if (t) g.add(tpNode, FIT("timestamp"), $rdf.literal(iso(t), null, XSD("dateTime")));

    const pos = tp.Position?.[0];
    const lat = pos?.LatitudeDegrees?.[0];
    const lon = pos?.LongitudeDegrees?.[0];
    const alt = tp.AltitudeMeters?.[0];
    const hr  = tp.HeartRateBpm?.[0]?.Value?.[0];
    const w   = findWatts(tp.Extensions);

    // GPS and altitude on SensorData
    if (lat) g.add(sdNode, FIT("latitude"),  $rdf.literal(String(lat), null, XSD("decimal")));
    if (lon) g.add(sdNode, FIT("longitude"), $rdf.literal(String(lon), null, XSD("decimal")));
    if (alt) g.add(sdNode, FIT("altitude"),  $rdf.literal(String(alt), null, XSD("decimal")));
    if (hr)  g.add(sdNode, FIT("heartRate"), $rdf.literal(String(hr), null, XSD("integer")));
    if (w!=null) g.add(sdNode, FIT("powerOutput"), $rdf.literal(String(w), null, XSD("float")));
  });

  const ttl = await new Promise((resolve, reject) =>
    $rdf.serialize(null, g, "http://example.org/fitness#", "text/turtle", (e, s) => (e ? reject(e) : resolve(s)))
  );

  return {
    ttl,
    stats: {
      sport, 
      durationSec: Math.round(durationSec), 
      durationXSD: toXsdDuration(durationSec),
      avgHR, 
      maxHR, 
      distanceM: totalDistance, 
      avgPower
    },
    gpsData,
    trackpointDetails
  };
}

/* ===== Routes ===== */
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const filePath = req.file.path;
    const buffer = fs.readFileSync(filePath);
    const { ttl, stats, gpsData, trackpointDetails } = await convertTcx(buffer);

    // save TTL under public/ so it's downloadable
    if (!fs.existsSync("public")) fs.mkdirSync("public");
    if (!fs.existsSync("public/ttl")) fs.mkdirSync("public/ttl");

    const outName = `activity_${Date.now()}.ttl`;
    const outPath = path.join("public", "ttl", outName);
    fs.writeFileSync(outPath, ttl);

    // cleanup upload
    fs.unlink(filePath, () => {});

    console.log('Converted activity:', stats);
    console.log('GPS points:', gpsData.length);

    res.json({
      ...stats,
      turtleUrl: `/ttl/${outName}`,
      gpsData,
      trackpointDetails
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: e.message || "Conversion failed" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`➡️  http://localhost:${PORT}`));