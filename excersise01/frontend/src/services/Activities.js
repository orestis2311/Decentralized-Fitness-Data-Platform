// src/services/Activities.js
// Add this file. No changes to teammates' code needed.

import {
  getSolidDataset,
  getThingAll,
  getStringNoLocale,
  getUrlAll,
  getContainedResourceUrlAll,
} from "@inrupt/solid-client";

const NS = {
  rdfType: "http://www.w3.org/1999/02/22-rdf-syntax-ns#type",
  dctTitle: "http://purl.org/dc/terms/title",
  dctCreated: "http://purl.org/dc/terms/created",
  exDistance: "http://example.org/fitness#distanceMeters",
  exDuration: "http://example.org/fitness#durationSeconds",
  exAvgHR: "http://example.org/fitness#avgHeartRate",
  exTtlUrl: "http://example.org/fitness#ttlUrl",
  exType: "http://example.org/fitness#type", // Running/Cycling/etc. if your index stores it
};

// Change these to match final paths
const guessIndexUrl = (podUrl) =>
  `${podUrl.replace(/\/$/, "")}/public/fitness/index.ttl`;
const guessContainerUrl = (podUrl) =>
  `${podUrl.replace(/\/$/, "")}/public/fitness/`;

export async function loadActivitiesFromPod({ podUrl, solidFetch }) {
  if (!podUrl || !solidFetch) return [];

  // 1) Try the official index.ttl (Bullet 3 happy path)
  try {
    const indexUrl = guessIndexUrl(podUrl);
    const ds = await getSolidDataset(indexUrl, { fetch: solidFetch });
    const things = getThingAll(ds);

    const items = things.map((t) => {
      const createdAt = getStringNoLocale(t, NS.dctCreated);
      const title = getStringNoLocale(t, NS.dctTitle);
      const distance = num(getStringNoLocale(t, NS.exDistance));
      const duration = num(getStringNoLocale(t, NS.exDuration));
      const avgHR = num(getStringNoLocale(t, NS.exAvgHR));
      const ttlUrl =
        getStringNoLocale(t, NS.exTtlUrl) || getUrlAll(t, NS.exTtlUrl)?.[0];
      const type =
        getStringNoLocale(t, NS.exType) || "Activity";

      return shapeActivity({
        id: ttlUrl || title || createdAt || rid(),
        type,
        title: title || "Activity",
        createdAt: createdAt || new Date().toISOString(),
        distanceMeters: distance ?? 0,
        durationSeconds: duration ?? 0,
        avgHeartRate: avgHR ?? null,
        points: [],     
        ttlText: "",    
      });
    });

    if (items.length > 0) return items;
  } catch (e) {
    // index.ttl might not exist yet -> fall through to container scan
  }

  // 2) Fallback: scan a container for .ttl files (works even before index.ttl exists)
  try {
    const containerUrl = guessContainerUrl(podUrl);
    const container = await getSolidDataset(containerUrl, { fetch: solidFetch });
    const children = getContainedResourceUrlAll(container)
      .filter((u) => u.endsWith(".ttl"));

    // Fabricate minimal activities from filenames
    const items = children.map((url) =>
      shapeActivity({
        id: url,
        type: "Activity",
        title: basename(url),
        createdAt: new Date().toISOString(),
        distanceMeters: 0,
        durationSeconds: 0,
        avgHeartRate: null,
        points: [],
        ttlText: "",
      })
    );

    return items;
  } catch (e) {
    // No container either → return empty, components can show mock or "no data"
    return [];
  }
}

// ---- helpers ----
function shapeActivity(a) {
  return {
    id: a.id,
    type: a.type,
    title: a.title,
    createdAt: a.createdAt,
    distanceMeters: a.distanceMeters,
    durationSeconds: a.durationSeconds,
    avgHeartRate: a.avgHeartRate,
    points: a.points || [],
    ttlText: a.ttlText || "",
  };
}
function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function basename(url) {
  try {
    return decodeURIComponent(url.split("/").filter(Boolean).pop() || url);
  } catch {
    return url;
  }
}
function rid() {
  return "act-" + Math.random().toString(36).slice(2, 10);
}
