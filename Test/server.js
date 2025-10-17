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
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s ? s + "S" : ""}`;
}
function findWatts(obj) {
  if (!obj || typeof obj !== "object") return null;
  if (Object.prototype.hasOwnProperty.call(obj, "Watts")) {
    const raw = Array.isArray(obj.Watts) ? obj.Watts[0] : obj.Watts;
    const val = Number(raw);
    return Number.isFinite(val) ? val : null;
  }
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object") {
      const w = findWatts(v);
      if (w != null) return w;
    }
  }
  return null;
}

/* ===== Core converter (buffer -> {ttl, stats}) ===== */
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

  // Stats
  const times = tps.map(tp => tp.Time?.[0]).filter(Boolean).map(t => new Date(t));
  const start = times[0], end = times[times.length - 1];
  const durationSec = (start && end) ? (end - start) / 1000 : 0;

  const hrVals = tps.map(tp => Number(tp.HeartRateBpm?.[0]?.Value?.[0])).filter(Number.isFinite);
  const avgHR = hrVals.length ? Math.round(hrVals.reduce((a,b)=>a+b,0) / hrVals.length) : null;
  const maxHR = hrVals.length ? Math.max(...hrVals) : null;

  const totalDistance = laps
    .map(l => Number(l.DistanceMeters?.[0]))
    .filter(Number.isFinite)
    .reduce((a,b)=>a+b, 0) || null;

  const watts = [];
  for (const tp of tps) {
    const w = tp.Extensions?.[0] ? findWatts(tp.Extensions[0]) : null;
    if (Number.isFinite(w)) watts.push(w);
  }
  const totalPower = watts.length ? watts.reduce((a,b)=>a+b,0) : null;

  // RDF graph
  const activity = FIT("activity1");
  g.add(activity, RDF("type"), FIT(sport));
  const person = FIT("athlete1");
  g.add(person, RDF("type"), FOAF("Person"));
  g.add(activity, FIT("performedBy"), person);

  if (durationSec)        g.add(activity, FIT("duration"),          $rdf.literal(toXsdDuration(durationSec), null, XSD("duration")));
  if (avgHR !== null)     g.add(activity, FIT("averageHeartRate"),  $rdf.literal(String(avgHR), null, XSD("decimal")));
  if (maxHR !== null)     g.add(activity, FIT("maxHeartRate"),      $rdf.literal(String(maxHR), null, XSD("integer")));
  if (totalDistance!==null) g.add(activity, FIT("totalDistance"),    $rdf.literal(String(totalDistance), null, XSD("float")));
  if (totalPower !== null)  g.add(activity, FIT("totalPowerOutput"), $rdf.literal(String(totalPower), null, XSD("float")));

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
    const hr  = tp.HeartRateBpm?.[0]?.Value?.[0];
    const w   = tp.Extensions?.[0] ? findWatts(tp.Extensions[0]) : null;

    if (lat) g.add(sdNode, FIT("latitude"),  $rdf.literal(String(lat), null, XSD("decimal")));
    if (lon) g.add(sdNode, FIT("longitude"), $rdf.literal(String(lon), null, XSD("decimal")));
    if (hr)  g.add(sdNode, FIT("heartRate"), $rdf.literal(String(hr), null, XSD("integer")));
    if (w!=null) g.add(sdNode, FIT("powerOutput"), $rdf.literal(String(w), null, XSD("float")));
  });

  const ttl = await new Promise((resolve, reject) =>
    $rdf.serialize(null, g, "http://example.org/fitness#", "text/turtle", (e, s) => (e ? reject(e) : resolve(s)))
  );

  return {
    ttl,
    stats: {
      sport, durationSec: Math.round(durationSec), durationXSD: toXsdDuration(durationSec),
      avgHR, maxHR, distanceM: totalDistance, totalPower
    }
  };
}

/* ===== Routes ===== */
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const filePath = req.file.path;
    const buffer = fs.readFileSync(filePath);
    const { ttl, stats } = await convertTcx(buffer);

    // save TTL under public/ so it's downloadable
    if (!fs.existsSync("public")) fs.mkdirSync("public");
    if (!fs.existsSync("public/ttl")) fs.mkdirSync("public/ttl");

    const outName = `activity_${Date.now()}.ttl`;
    const outPath = path.join("public", "ttl", outName);
    fs.writeFileSync(outPath, ttl);

    // cleanup upload
    fs.unlink(filePath, () => {});

    res.json({
      ...stats,
      turtleUrl: `/ttl/${outName}`
    });
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: e.message || "Conversion failed" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`➡️  http://localhost:${PORT}`));
