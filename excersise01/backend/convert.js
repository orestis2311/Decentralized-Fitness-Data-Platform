// fix this logic

// convert.js (module)

const xml2js = require("xml2js");
const $rdf = require("rdflib");

const RDF  = $rdf.Namespace("http://www.w3.org/1999/02/22-rdf-syntax-ns#");
const FIT  = $rdf.Namespace("http://example.org/fitness#");
const FOAF = $rdf.Namespace("http://xmlns.com/foaf/0.1/");
const XSD  = $rdf.Namespace("http://www.w3.org/2001/XMLSchema#");

let acNo ;
let lapNo ;
let trackNo ;
let trackPointNo ;
let personNo ;
let sensorDataNo ;
let fileID ;
let deviceNo ;
let g;


function resetVariables(){
  
  acNo = 1;
  lapNo = 1;
  trackNo = 1;
  trackPointNo = 1;
  personNo = 1;
  sensorDataNo = 1;
  fileID = 1;
  deviceNo = 1;
  g = $rdf.graph();

}


//assumption is the activities is done by one person
async function convertTcxToTtl(tcxText) {

  resetVariables();

  const tcx = await parseXml(tcxText);
  const db  = tcx.TrainingCenterDatabase;

  const activities = db?.Activities?.[0]?.Activity;
  const person = FIT("athlete1");
  g.add(person, RDF("type"), FOAF("Person"));

  activities.forEach((activity, index) => {
      handleActivity(activity);
  }); 
  
}



//add all statements that have to do with the activity
function handleActivity(activity){

  const act = db?.Activities?.[0]?.Activity?.[0];
  const sport = act.$?.Sport || "Activity";

  //add activity instance creation statement
  g.add(FIT("ac" + acNo), RDF("type"), FIT(sport));
  acNo++;

  //handle person
  g.add(FIT("ac" + acNo), FIT("performedBy"),  FIT("athlete1"));

  //extract data for the activity
  extractAverageHeartRate(activity);
  extractMaxHeartRate(activity);
  extractDuration(activity);
  extractTotalDistance(activity);


}

function extractMaxHeartRate(activity){
  const laps = activity?.Lap;
  let maxHeartRates = [];
  let max = -1;

  laps.forEach((lap) =>{
    maxHeartRates.push(Number(lap.MaximumHeartRateBpm[0].Value[0]));
  })

  for(let i = 0; i<maxHeartRates.length; i++){
    if (maxHeartRates[i] > max){
      max = maxHeartRates[i];
    }
  }

  const subject = FIT("ac" + activityNo);
  const predicate = FIT("maxHeartRate");
  const object = $rdf.literal(String(max), null, XSD("integer"));

  g.add(subject,predicate,object);

}


function parseXml(text) {
  return new Promise((resolve, reject) =>
    xml2js.parseString(text, { explicitArray: true }, (err, obj) =>
      err ? reject(err) : resolve(obj)
    )
  );
}

function extractAverageHeartRate(activity){

  const laps = activity?.Lap;
  let avgHeartRates = [];
  let times = [];

  laps.forEach((lap) =>{

    avgHeartRates.push(Number(lap.AverageHeartRateBpm[0].Value[0]));
    times.push(Number(lap.TotalTimeSeconds[0]));

  })

  let totalBeats = 0
  let totalTime = 0;
  for(let i = 0; i<avgHeartRates.length; i++){
    totalBeats += times[i]*avgHeartRates[i];
    totalTime += times[i]; 
  }

  avgHeartRate = totalBeats/totalTime;

  const subject = FIT("ac" + activityNo);
  const predicate = FIT("averageHeartRate");
  const object = $rdf.literal(String(averageHeartRate), null, XSD("decimal"));

  g.add(subject,predicate,object);
}

function extractDuration(activity){

  const laps = activity?.Lap;

  let duration = 0;
  laps.forEach((lap) =>{

    duration += Number(lap.TotalTimeSeconds[0]);

  })

  const subject = FIT("ac" + activityNo);
  const predicate = FIT("duration");
  const object = $rdf.literal(String(toXsdDuration(duration)), null, XSD("duration"));

  g.add(subject,predicate,object);

}

function toXsdDuration(seconds) {
  seconds = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s ? s + "S" : ""}`;
}

function extractTotalDistance(activity){
  
  const laps = activity?.Lap;

  let totalDistance = 0;
  for(let i = 0; i<laps.length; i++){
    totalDistance += Number(laps.DistanceMeters[0]);
  }

  const subject = FIT("ac" + activityNo);
  const predicate = FIT("totalDistance");
  const object = $rdf.literal(String(totalDistance), null, XSD("float"));

  g.add(subject,predicate,object);

}

/*


/**
 * Convert TCX (string) -> TTL (string)
 
async function convertTcxToTtl(tcxText) {
  const tcx = await parseXml(tcxText);

  const g = $rdf.graph();

  const db  = tcx.TrainingCenterDatabase;
  const act = db?.Activities?.[0]?.Activity?.[0];
  if (!act) throw new Error("No <Activity> found in TCX.");

  const sport = act.$?.Sport || "Activity"; // Running|Cycling|Swimming|...
  const laps  = act.Lap || [];
  const tps   = laps.flatMap(l => (l.Track || []).flatMap(t => t.Trackpoint || []));

  // summary
  const times = tps.map(tp => tp.Time?.[0]).filter(Boolean).map(t => new Date(t));
  const start = times[0], end = times[times.length - 1];
  const durationSec = start && end ? (end - start) / 1000 : 0;

  const hrVals = tps
    .map(tp => maybeNumber(tp?.HeartRateBpm?.[0]?.Value?.[0]))
    .filter(v => v !== null);
  const avgHR = hrVals.length ? Math.round(hrVals.reduce((a,b)=>a+b,0) / hrVals.length) : null;
  const maxHR = hrVals.length ? Math.max(...hrVals) : null;

  const totalDistance =
    laps
      .map(l => maybeNumber(l.DistanceMeters?.[0]))
      .filter(v => v !== null)
      .reduce((a,b)=>a+b, 0) || null;

  const watts = tps.map(findWattsFromTP).filter(v => v !== null);
  const totalPower = watts.length ? watts.reduce((a,b)=>a+b,0) : null;

  // resources
  const activity = FIT("activity1");
  g.add(activity, RDF("type"), FIT(sport)); // fit:Running / fit:Cycling / ...

  const person = FIT("athlete1");
  g.add(person, RDF("type"), FOAF("Person"));
  g.add(activity, FIT("performedBy"), person);

  if (durationSec)         g.add(activity, FIT("duration"),          $rdf.literal(toXsdDuration(durationSec), null, XSD("duration")));
  if (avgHR !== null)      g.add(activity, FIT("averageHeartRate"),  $rdf.literal(String(avgHR), null, XSD("decimal")));
  if (maxHR !== null)      g.add(activity, FIT("maxHeartRate"),      $rdf.literal(String(maxHR), null, XSD("integer")));
  if (totalDistance !== null) g.add(activity, FIT("totalDistance"),  $rdf.literal(String(totalDistance), null, XSD("float")));
  if (totalPower !== null)   g.add(activity, FIT("totalPowerOutput"),$rdf.literal(String(totalPower), null, XSD("float")));

  const device = FIT("device1");
  g.add(device, RDF("type"), FIT("Device"));
  const creatorName = getCreatorName(act);
  if (creatorName) {
    g.add(device, $rdf.sym("http://www.w3.org/2000/01/rdf-schema#label"), $rdf.literal(String(creatorName)));
  }

  tps.forEach((tp, i) => {
    const tpNode = FIT(`tp${i+1}`);
    const sdNode = FIT(`sd${i+1}`);
    g.add(activity, FIT("hasTrackpoint"), tpNode);
    g.add(tpNode,   RDF("type"), FIT("Trackpoint"));
    g.add(tpNode,   FIT("hasSensorData"), sdNode);
    g.add(sdNode,   RDF("type"), FIT("SensorData"));
    g.add(tpNode,   FIT("recordedBy"), device);

    const t = tp.Time?.[0];
    if (t) g.add(tpNode, FIT("timestamp"), $rdf.literal(iso(t), null, XSD("dateTime")));

    const pos = tp.Position?.[0];
    const lat = pos?.LatitudeDegrees?.[0];
    const lon = pos?.LongitudeDegrees?.[0];
    const hr  = tp?.HeartRateBpm?.[0]?.Value?.[0];
    const w   = findWattsFromTP(tp);

    if (lat != null) g.add(sdNode, FIT("latitude"),  $rdf.literal(String(lat), null, XSD("decimal")));
    if (lon != null) g.add(sdNode, FIT("longitude"), $rdf.literal(String(lon), null, XSD("decimal")));
    if (hr  != null) g.add(sdNode, FIT("heartRate"), $rdf.literal(String(hr),  null, XSD("integer")));
    if (w   != null) g.add(sdNode, FIT("powerOutput"), $rdf.literal(String(w), null, XSD("float")));
  });

  // Return TTL string
  const ttl = await serializeTurtle(g, "http://example.org/fitness#");
  return ttl;
}

// Proper rdflib namespaces
const RDF  = $rdf.Namespace("http://www.w3.org/1999/02/22-rdf-syntax-ns#");
const FIT  = $rdf.Namespace("http://example.org/fitness#");
const FOAF = $rdf.Namespace("http://xmlns.com/foaf/0.1/");
const XSD  = $rdf.Namespace("http://www.w3.org/2001/XMLSchema#");

const iso = (s) => new Date(s).toISOString();

function toXsdDuration(seconds) {
  seconds = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `PT${h ? h + "H" : ""}${m ? m + "M" : ""}${s ? s + "S" : ""}`;
}

function getCreatorName(activity) {
  const c = activity?.Creator?.[0];
  return c?.Name?.[0] || c?.ProductName?.[0] || c?.$?.id || null;
}

function maybeNumber(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
}

function findWattsFromTP(tp) {
  // TCX power is often in Garmin extensions like ns3:TPX/ns3:Watts
  const watts =
    tp?.Extensions?.[0]?.["ns3:TPX"]?.[0]?.["ns3:Watts"]?.[0] ??
    tp?.Extensions?.[0]?.["ns2:TPX"]?.[0]?.["ns2:Watts"]?.[0] ??
    null;
  return maybeNumber(watts);
}

// Promisified helpers


function serializeTurtle(graph, base = "http://example.org/fitness#") {
  return new Promise((resolve, reject) =>
    $rdf.serialize(null, graph, base, "text/turtle", (err, ttl) =>
      err ? reject(err) : resolve(ttl)
    )
  );
}

*/
module.exports = { convertTcxToTtl };
