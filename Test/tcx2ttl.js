// tcx2ttl.js  — uses your ontology terms exactly
const fs = require("fs");
const path = require("path");
const xml2js = require("xml2js");
const $rdf = require("rdflib");

// ===== Namespaces (from ontology.ttl) =====
const FIT  = $rdf.Namespace("http://example.org/fitness#");
const RDF  = $rdf.Namespace("http://www.w3.org/1999/02/22-rdf-syntax-ns#");
const XSD  = $rdf.Namespace("http://www.w3.org/2001/XMLSchema#");
const FOAF = $rdf.Namespace("http://xmlns.com/foaf/0.1/");

// ===== CLI args =====
if (process.argv.length < 3) {
  console.error("Usage: node tcx2ttl.js <file.tcx>");
  process.exit(1);
}
const inPath = process.argv[2];
const outPath = path.join(
  path.dirname(inPath),
  path.basename(inPath, path.extname(inPath)) + ".ttl"
);

// ===== helpers =====
const iso = s => new Date(s).toISOString();
function toXsdDuration(seconds) {
  seconds = Math.max(0, Math.round(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s ? s + "S" : ""}`;
}
function getCreatorName(activity) {
  // Try Activity->Creator->Name or Build items if present
  const c = activity?.Creator?.[0];
  const name =
    c?.Name?.[0] ||
    c?.ProductName?.[0] ||
    c?.$?.id ||
    null;
  return name;
}
// Find Watts anywhere under Extensions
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

// ===== main =====
fs.readFile(inPath, (err, xml) => {
  if (err) throw err;

  xml2js.parseString(xml, { explicitArray: true }, (err, tcx) => {
    if (err) throw err;

    const g = $rdf.graph();

    // --- extract higher-level TCX nodes
    const db  = tcx.TrainingCenterDatabase;
    const act = db?.Activities?.[0]?.Activity?.[0];
    if (!act) throw new Error("No <Activity> found in TCX.");

    const sport = act.$?.Sport || "Activity"; // Running|Cycling|Swimming
    const laps  = act.Lap || [];
    const tps   = laps.flatMap(l => (l.Track || []).flatMap(t => t.Trackpoint || []));

    // --- compute summary metrics
    const times = tps.map(tp => tp.Time?.[0]).filter(Boolean).map(t => new Date(t));
    const start = times[0], end = times[times.length - 1];
    const durationSec = (start && end) ? (end - start) / 1000 : 0;

    const hrVals = tps
      .map(tp => Number(tp.HeartRateBpm?.[0]?.Value?.[0]))
      .filter(v => Number.isFinite(v));
    const avgHR = hrVals.length ? Math.round(hrVals.reduce((a,b)=>a+b,0) / hrVals.length) : null;
    const maxHR = hrVals.length ? Math.max(...hrVals) : null;

    const totalDistance = laps
      .map(l => Number(l.DistanceMeters?.[0]))
      .filter(Number.isFinite)
      .reduce((a,b)=>a+b, 0) || null;

    const watts = [];
    for (const tp of tps) {
      const ex = tp.Extensions?.[0];
      const w = ex ? findWatts(ex) : null;
      if (Number.isFinite(w)) watts.push(w);
    }
    const totalPower = watts.length ? watts.reduce((a,b)=>a+b,0) : null;

    // --- build RDF per your ontology
    const activity = FIT("activity1");
    g.add(activity, RDF("type"), FIT(sport));             // fit:Running / fit:Cycling / fit:Swimming

    // Minimal person because fit:performedBy expects foaf:Person
    const person = FIT("athlete1");
    g.add(person, RDF("type"), FOAF("Person"));
    g.add(activity, FIT("performedBy"), person);

    if (durationSec)     g.add(activity, FIT("duration"),          $rdf.literal(toXsdDuration(durationSec), null, XSD("duration")));
    if (avgHR !== null)  g.add(activity, FIT("averageHeartRate"),  $rdf.literal(String(avgHR), null, XSD("decimal")));
    if (maxHR !== null)  g.add(activity, FIT("maxHeartRate"),      $rdf.literal(String(maxHR), null, XSD("integer")));
    if (totalDistance!==null) g.add(activity, FIT("totalDistance"),    $rdf.literal(String(totalDistance), null, XSD("float")));
    if (totalPower !== null)  g.add(activity, FIT("totalPowerOutput"), $rdf.literal(String(totalPower), null, XSD("float")));

    // Optional: create one Device instance and link all trackpoints to it
    const device = FIT("device1");
    g.add(device, RDF("type"), FIT("Device"));
    const creatorName = getCreatorName(act);
    if (creatorName) {
      // store as rdfs:label if you later extend ontology; for now it's fine to skip datatype
      g.add(device, $rdf.sym("http://www.w3.org/2000/01/rdf-schema#label"), $rdf.literal(String(creatorName)));
    }

    // Trackpoints & SensorData
    tps.forEach((tp, i) => {
      const tpNode = FIT(`tp${i+1}`);
      const sdNode = FIT(`sd${i+1}`);
      g.add(activity, FIT("hasTrackpoint"), tpNode);
      g.add(tpNode,   RDF("type"), FIT("Trackpoint"));
      g.add(tpNode,   FIT("hasSensorData"), sdNode);
      g.add(sdNode,   RDF("type"), FIT("SensorData"));

      // recordedBy (Device) on Trackpoint
      g.add(tpNode, FIT("recordedBy"), device);

      // timestamp
      const t = tp.Time?.[0];
      if (t) g.add(tpNode, FIT("timestamp"), $rdf.literal(iso(t), null, XSD("dateTime")));

      // lat/lon/HR/Power on SensorData
      const pos = tp.Position?.[0];
      const lat = pos?.LatitudeDegrees?.[0];
      const lon = pos?.LongitudeDegrees?.[0];
      const hr  = tp.HeartRateBpm?.[0]?.Value?.[0];
      const wEx = tp.Extensions?.[0] ? findWatts(tp.Extensions[0]) : null;

      if (lat) g.add(sdNode, FIT("latitude"),  $rdf.literal(String(lat), null, XSD("decimal")));
      if (lon) g.add(sdNode, FIT("longitude"), $rdf.literal(String(lon), null, XSD("decimal")));
      if (hr)  g.add(sdNode, FIT("heartRate"), $rdf.literal(String(hr), null, XSD("integer")));
      if (wEx != null) g.add(sdNode, FIT("powerOutput"), $rdf.literal(String(wEx), null, XSD("float")));
    });

    // --- serialize
    $rdf.serialize(null, g, "http://example.org/fitness#", "text/turtle", (err, ttl) => {
      if (err) throw err;
      fs.writeFileSync(outPath, ttl);
      console.log(`✅ Wrote ${outPath}`);
      console.log(`Summary → duration=${Math.round(durationSec)}s, avgHR=${avgHR ?? "n/a"}, maxHR=${maxHR ?? "n/a"}, distance=${totalDistance ?? "n/a"} m`);
    });
  });
});
