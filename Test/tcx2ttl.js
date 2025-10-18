const fs = require('fs');
const path = require('path');
const { parseStringPromise } = require('xml2js');

// ---------- Namespaces (must match ontology.ttl) ----------
const NS = {
  FIT: 'http://example.org/fitness#',
  FOAF: 'http://xmlns.com/foaf/0.1/',
  RDF: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  RDFS: 'http://www.w3.org/2000/01/rdf-schema#',
  XSD: 'http://www.w3.org/2001/XMLSchema#',
};

// ---------- Small helpers ----------
const arr = (x) => (Array.isArray(x) ? x : (x ? [x] : []));
const num = (x) => (x == null ? NaN : Number(x));
const lit = (val, dtype) => {
  // escape quotes and backslashes for Turtle string literal
  const s = String(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return dtype ? `"${s}"^^<${dtype}>` : `"${s}"`;
};

const isoDuration = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'PT0S';
  let s = Math.round(seconds);
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60);   s -= m * 60;
  const parts = ['PT'];
  if (h) parts.push(`${h}H`);
  if (m) parts.push(`${m}M`);
  parts.push(`${s}S`);
  return parts.join('');
};

function safeDate(v) {
  try { const d = new Date(v); return isNaN(d) ? null : d; } catch { return null; }
}

// ---------- Summary extractor (robust to single/multiple laps) ----------
function parseSummary(activity) {
  const sport = activity.$?.Sport || 'Unknown';
  const laps = arr(activity.Lap);
  const trackpoints = laps.flatMap(lap =>
    arr(lap.Track).flatMap(t => arr(t.Trackpoint))
  );

  // Duration — prefer Lap.TotalTimeSeconds; fallback to first/last TP time diff
  let durationSec = laps.reduce((sum, lap) => sum + (num(lap.TotalTimeSeconds?.[0]) || 0), 0);
  if (!durationSec && trackpoints.length > 1) {
    const firstT = safeDate(trackpoints[0].Time?.[0]);
    const lastT  = safeDate(trackpoints[trackpoints.length - 1].Time?.[0]);
    const diff = firstT && lastT ? (lastT - firstT) / 1000 : 0;
    if (diff > 0) durationSec = Math.round(diff);
  }

  // Total distance — sum of Lap.DistanceMeters
  const totalDistance = laps.reduce((sum, lap) => sum + (num(lap.DistanceMeters?.[0]) || 0), 0);

  // HR from trackpoints (fallback: first lap avg/max)
  const hrVals = trackpoints
    .map(tp => num(tp.HeartRateBpm?.[0]?.Value?.[0]))
    .filter(v => Number.isFinite(v));
  const lapAvg = num(laps[0]?.AverageHeartRateBpm?.[0]?.Value?.[0]);
  const lapMax = num(laps[0]?.MaximumHeartRateBpm?.[0]?.Value?.[0]);

  const avgHR = hrVals.length
    ? Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length)
    : (Number.isFinite(lapAvg) ? lapAvg : undefined);

  const maxHR = hrVals.length
    ? Math.max(...hrVals)
    : (Number.isFinite(lapMax) ? lapMax : undefined);

  // Power (optional in TCX – in Garmin TPX extensions)
  const powerVals = trackpoints
    .map(tp => num(tp.Extensions?.[0]?.TPX?.[0]?.Watts?.[0]))
    .filter(v => Number.isFinite(v));
  const totalPower = powerVals.length ? powerVals.reduce((a, b) => a + b, 0) : undefined;

  return {
    sport,
    durationSec,
    durationISO: isoDuration(durationSec || 0),
    totalDistance,     // meters
    avgHR,
    maxHR,
    totalPower,
    trackpoints,
  };
}

// Map sport string (from TCX) to ontology subclasses of fit:Activity
function activityClassForSport(s) {
  const t = String(s || '').toLowerCase();
  if (t.includes('run')) return 'Running';
  if (t.includes('cycl') || t.includes('bike')) return 'Cycling';
  if (t.includes('swim')) return 'Swimming';
  return 'Activity';
}

// ---------- TTL builder ----------
function toTurtle(activityId, meta) {
  const {
    sport, durationISO, totalDistance, avgHR, maxHR, totalPower, trackpoints,
  } = meta;

  const lines = [];
  // Prefixes
  lines.push(
    `@prefix fit:  <${NS.FIT}> .`,
    `@prefix foaf: <${NS.FOAF}> .`,
    `@prefix rdf:  <${NS.RDF}> .`,
    `@prefix rdfs: <${NS.RDFS}> .`,
    `@prefix xsd:  <${NS.XSD}> .`,
    ``,
  );

  // Core instances (simple demo Person & Device; you can wire these to real ids later)
  const personIRI = `fit:person_default`;
  const deviceIRI = `fit:device_default`;
  const activityIRI = `fit:activity_${activityId}`;

  lines.push(
    `${personIRI} a foaf:Person ;`,
    `  foaf:name ${lit('Athlete')} .`,
    ``,
    `${deviceIRI} a fit:Device ;`,
    `  rdfs:label ${lit('Unknown Device')} .`,
    ``
  );

  // Activity node with summary properties
  const actClass = activityClassForSport(sport);
  const summaries = [];

  // Duration (xsd:duration)
  if (durationISO) summaries.push(`fit:duration ${lit(durationISO, NS.XSD + 'duration')}`);
  // Avg / Max HR (xsd:integer) - FIXED: changed from decimal to integer
  if (Number.isFinite(avgHR)) summaries.push(`fit:averageHeartRate ${lit(avgHR, NS.XSD + 'integer')}`);
  if (Number.isFinite(maxHR)) summaries.push(`fit:maxHeartRate ${lit(maxHR, NS.XSD + 'integer')}`);
  // Distance (xsd:decimal meters)
  if (Number.isFinite(totalDistance)) summaries.push(`fit:totalDistance ${lit(totalDistance.toFixed(2), NS.XSD + 'decimal')}`);
  // Total Power (if present)
  if (Number.isFinite(totalPower)) summaries.push(`fit:totalPowerOutput ${lit(totalPower.toFixed(2), NS.XSD + 'decimal')}`);

  // performedBy (Person)
  summaries.push(`fit:performedBy ${personIRI}`);
  // REMOVED: fit:recordedBy from Activity (only belongs on Trackpoints)

  lines.push(
    `${activityIRI} a fit:${actClass} ;`,
    `  ${summaries.join(' ;\n  ')} .`,
    ``
  );

  // Trackpoints + SensorData
  trackpoints.forEach((tp, idx) => {
    const tpId = `${activityId}_${String(idx + 1).padStart(5, '0')}`;
    const tpIRI = `fit:tp_${tpId}`;
    const sdIRI = `fit:sd_${tpId}`;

    const time = tp.Time?.[0];
    const pos = tp.Position?.[0] || {};
    const lat = num(pos.LatitudeDegrees?.[0]);
    const lon = num(pos.LongitudeDegrees?.[0]);
    const alt = num(tp.AltitudeMeters?.[0]);
    const hr  = num(tp.HeartRateBpm?.[0]?.Value?.[0]);
    const watts = num(tp.Extensions?.[0]?.TPX?.[0]?.Watts?.[0]);

    // Trackpoint node - FIXED: removed lat/lon from here
    const tpProps = [];
    if (time) tpProps.push(`fit:timestamp ${lit(time, NS.XSD + 'dateTime')}`);
    tpProps.push(`fit:recordedBy ${deviceIRI}`);

    // Link TP to Activity
    lines.push(`${activityIRI} fit:hasTrackpoint ${tpIRI} .`);
    lines.push(
      `${tpIRI} a fit:Trackpoint ;`,
      `  ${tpProps.join(' ;\n  ')} .`,
      ``
    );

    // SensorData node - FIXED: lat/lon/alt now only here
    const sdProps = [];
    if (Number.isFinite(lat)) sdProps.push(`fit:latitude ${lit(lat, NS.XSD + 'decimal')}`);
    if (Number.isFinite(lon)) sdProps.push(`fit:longitude ${lit(lon, NS.XSD + 'decimal')}`);
    if (Number.isFinite(alt)) sdProps.push(`fit:altitude ${lit(alt, NS.XSD + 'decimal')}`);
    if (Number.isFinite(hr)) sdProps.push(`fit:heartRate ${lit(hr, NS.XSD + 'integer')}`);
    if (Number.isFinite(watts)) sdProps.push(`fit:powerOutput ${lit(watts, NS.XSD + 'float')}`);

    if (sdProps.length) {
      // Link SensorData to Trackpoint
      lines.push(`${tpIRI} fit:hasSensorData ${sdIRI} .`);
      lines.push(
        `${sdIRI} a fit:SensorData ;`,
        `  ${sdProps.join(' ;\n  ')} .`,
        ``
      );
    }
  });

  return lines.join('\n');
}

// ---------- Main ----------
(async () => {
  const inFile = process.argv[2];
  if (!inFile) {
    console.error('Usage: node tcx2ttl.js path/to/activity.tcx');
    process.exit(1);
  }
  if (!fs.existsSync(inFile)) {
    console.error(`Input not found: ${inFile}`);
    process.exit(1);
  }

  const xml = fs.readFileSync(inFile, 'utf8');
  let json;
  try {
    json = await parseStringPromise(xml, { explicitArray: true, mergeAttrs: false, trim: true });
  } catch (e) {
    console.error('Failed to parse TCX:', e.message);
    process.exit(1);
  }

  // TCX root variations: TrainingCenterDatabase > Activities > Activity
  const activity = arr(json?.TrainingCenterDatabase?.Activities?.[0]?.Activity)?.[0];
  if (!activity) {
    console.error('No <Activity> found in TCX.');
    process.exit(1);
  }

  // Build a stable-ish id from first timestamp or current time
  const meta = parseSummary(activity);
  const firstTpTime = meta.trackpoints?.[0]?.Time?.[0] || new Date().toISOString();
  const stamp = String(new Date(firstTpTime).getTime() || Date.now());
  const activityId = stamp; // you can choose a different id scheme

  // Turtle
  const ttl = toTurtle(activityId, meta);

  // Output path: public/ttl if present, else alongside TCX
  const projectRoot = process.cwd();
  const ttlDirCandidate = path.join(projectRoot, 'public', 'ttl');
  const outDir = fs.existsSync(ttlDirCandidate) ? ttlDirCandidate : path.dirname(inFile);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const outFile = path.join(outDir, `activity_${activityId}.ttl`);
  fs.writeFileSync(outFile, ttl, 'utf8');

  // Also print a tiny JSON summary for your server/UI if you want to consume it
  const summary = {
    sport: meta.sport,
    durationISO: meta.durationISO,
    averageHR: Number.isFinite(meta.avgHR) ? meta.avgHR : null,
    maxHR: Number.isFinite(meta.maxHR) ? meta.maxHR : null,
    totalDistance: Number.isFinite(meta.totalDistance) ? meta.totalDistance : null,
    totalPower: Number.isFinite(meta.totalPower) ? meta.totalPower : null,
    ttlFile: outFile,
  };

  console.log(JSON.stringify(summary, null, 2));
  console.error(`Wrote Turtle: ${outFile}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});