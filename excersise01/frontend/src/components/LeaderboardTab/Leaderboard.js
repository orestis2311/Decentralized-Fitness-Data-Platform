import React, { useEffect, useMemo, useState } from "react";
import "./Leaderboard.css";
import { getFriends, checkFriendActivitiesAccess } from "../../services/Friends";
import PodStorage from "../../services/PodStorage";
import { listActivitiesFromIndex } from "../../services/Activities";

export default function Leaderboard({ podUrl, solidFetch, refreshKey, webId }) {
  // friends state
  const [friends, setFriends] = useState([]);
  const [mutualMap, setMutualMap] = useState({});
  const [accessMap, setAccessMap] = useState({});
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [msg, setMsg] = useState("");

  // leaderboard
  const [activeSport, setActiveSport] = useState("Overall");
  const [leaderboardRows, setLeaderboardRows] = useState([]);

  // activities cache: { [webId]: activitySummary[] }
  const [allActivitiesMap, setAllActivitiesMap] = useState({});
  const [loadingActivities, setLoadingActivities] = useState(false);

  const sports = [
    { name: "Overall", icon: "🏆" },
    { name: "Running", icon: "🏃" },
    { name: "Cycling", icon: "🚴" },
    { name: "Swimming", icon: "🏊" },
  ];

  const confirmedFriends = useMemo(
    () => friends.filter((fid) => mutualMap[fid] === true),
    [friends, mutualMap]
  );

  function testName(name){
    console.log(name);
  }
function displayNameFromWebId(fid) {
  if (!fid) return "";

  // If it's the logged-in user
  if (fid === webId) return "You";

  try {
    const noProtocol = fid.replace(/^https?:\/\//, "");
    const dotIndex = noProtocol.indexOf(".");
    if (dotIndex === -1) return noProtocol;

    return noProtocol.substring(0, dotIndex);
  } catch {
    return fid;
  }
}



  // ---------- points logic (uses your index fields) ----------
  const WEIGHTS = { Swimming: 3.0, Running: 2.0, Cycling: 1.2 };

  function activityMatchesSport(a, sportName) {
    if (sportName === "Overall") return true;
    return (a.type || "").toLowerCase() === sportName.toLowerCase();
  }

  function activityPoints(a) {
    const type = a.type || "Cycling";
    const w = WEIGHTS[type] ?? 1;

    const distanceKm = (a.distanceMeters ?? 0) / 1000;
    const durationSec = a.durationSeconds ?? 0;

    const speedKmh = durationSec > 0 ? distanceKm / (durationSec / 3600) : 0;

    const distancePts = distanceKm * 100 * w;
    const speedPts = speedKmh * 20 * w;

    return Math.round(distancePts + speedPts);
  }

  // ---------- load friends ----------
  async function refreshFriends() {
    if (!podUrl || !solidFetch || !webId) return;
    setLoadingFriends(true);
    setMsg("");

    try {
      const list = await getFriends({ podUrl, fetch: solidFetch });
      setFriends(list);

      const accessEntries = await Promise.all(
        list.map(async (fid) => {
          try {
            const res = await checkFriendActivitiesAccess({
              myWebId: webId,
              friendWebId: fid,
              fetch: solidFetch,
            });
            return [fid, res]; // { mutual, access, reason? }
          } catch (e) {
            return [
              fid,
              { mutual: false, access: false, reason: e.message || "Failed to fetch" },
            ];
          }
        })
      );

      setAccessMap(Object.fromEntries(accessEntries));
      setMutualMap(
        Object.fromEntries(accessEntries.map(([fid, res]) => [fid, !!res.mutual]))
      );
    } catch (e) {
      setMsg(e.message || "Failed to refresh friends");
    } finally {
      setLoadingFriends(false);
    }
  }

  useEffect(() => {
    refreshFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podUrl, webId, solidFetch, refreshKey]);

  // ---------- load activities for me + confirmed friends with access ----------
  async function getAllActivitiesForWebId({ targetWebId, myWebId, myPodUrl, fetch }) {
    if (!targetWebId || !fetch) return [];

    const effectivePodUrl =
      targetWebId === myWebId
        ? myPodUrl
        : await PodStorage.getPodUrl(targetWebId, fetch);

    const activities = await listActivitiesFromIndex({
      fetch,
      podUrl: effectivePodUrl,
    });

    return activities || [];
  }

  useEffect(() => {
    async function loadEveryone() {
      if (!webId || !podUrl || !solidFetch) return;

      const friendIds = confirmedFriends.filter((fid) => accessMap[fid]?.access);
      const ids = [webId, ...friendIds];

      setLoadingActivities(true);
      try {
        const entries = await Promise.all(
          ids.map(async (id) => {
            try {
              const acts = await getAllActivitiesForWebId({
                targetWebId: id,
                myWebId: webId,
                myPodUrl: podUrl,
                fetch: solidFetch,
              });
              return [id, acts];
            } catch (e) {
              console.error("Failed to load activities for", id, e);
              return [id, []];
            }
          })
        );

        setAllActivitiesMap(Object.fromEntries(entries));
      } finally {
        setLoadingActivities(false);
      }
    }

    loadEveryone();
  }, [webId, podUrl, solidFetch, confirmedFriends, accessMap, refreshKey]);

  // ---------- compute leaderboard whenever sport or activities change ----------
  useEffect(() => {
    if (!webId) return;

    const ids = [webId, ...confirmedFriends.filter((fid) => accessMap[fid]?.access)];

    const rows = ids.map((id) => {
      const activities = allActivitiesMap[id] || [];
      const relevant = activities.filter((a) => activityMatchesSport(a, activeSport));

      const points = relevant.reduce((sum, a) => sum + activityPoints(a), 0);
      const distanceKm = relevant.reduce(
        (sum, a) => sum + ((a.distanceMeters ?? 0) / 1000),
        0
      );

      return {
        webId: id,
        name: id === webId ? "You" : displayNameFromWebId(id),
        points,
        distanceKm,
      };
    });

    rows.sort((a, b) => b.points - a.points);
    setLeaderboardRows(rows.map((r, idx) => ({ ...r, rank: idx + 1 })));
  }, [activeSport, allActivitiesMap, confirmedFriends, accessMap, webId]);

  // ---------- render ----------
  const loading = loadingFriends || loadingActivities;

  return (
    <div className="container">
      <div className="upperGrid">
        <h1>Leaderboards</h1>
        <div className="descriptionText">
          Compete with your friends across different activities
        </div>
        {msg && <div style={{ color: "crimson", marginTop: 8 }}>{msg}</div>}
      </div>

      <div className="sportTabs">
        {sports.map((sport) => (
          <div
            key={sport.name}
            className={`sportTab ${activeSport === sport.name ? "active" : ""}`}
            onClick={() => setActiveSport(sport.name)}
          >
            {sport.icon}
            <span>{sport.name}</span>
          </div>
        ))}
      </div>

      <div className="rankCard">
        <div className="rankHeader">
          <h3>{activeSport} Rankings</h3>
        </div>

        {loading && <div className="rankEmpty">Loading…</div>}

        {!loading && leaderboardRows.length === 0 && (
          <div className="rankEmpty">No data yet.</div>
        )}

        {!loading &&
          leaderboardRows.map((r) => (
            <div key={r.webId} className="rankRow">
              <div className={`rankBadge rank${r.rank}`}>{r.rank}</div>

              <div className="rankAvatar">{r.name.charAt(0).toUpperCase()}</div>

              <div className="rankInfo">
                <div className="rankName">{r.name}</div>
                <div className="rankMeta">{r.distanceKm.toFixed(1)} km</div>
              </div>

              <div className="rankPoints">
                <div className="rankPointsNum">{r.points.toLocaleString()}</div>
                <div className="rankPointsLbl">points</div>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
