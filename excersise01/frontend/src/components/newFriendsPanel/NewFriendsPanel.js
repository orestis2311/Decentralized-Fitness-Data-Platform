import React, { useEffect, useState } from "react";
import "./NewFriendsPanel.css";
import {
  addFriend,
  getFriends,
  checkFriendActivitiesAccess,
} from "../../services/Friends";
import { grantFitnessReadToFriend } from "../../services/Permissions";
import PodStorage from "../../services/PodStorage";
import { listActivitiesFromIndex } from "../../services/Activities";
import RecentActivities from "../RecentActivities/RecentActivities";
import FriendActivitiesDashboard from "../FriendActivitiesDashboard/FriendActivitiesDashboard";


const DEFAULT_POD_DOMAIN = "datapod.igrant.io";

function normalizeFriendWebId(rawInput) {
  const raw = (rawInput || "").trim();
  if (!raw) return "";

 
  if (/^https?:\/\//i.test(raw)) return raw;

 
  if (!/^[a-zA-Z0-9._-]+$/.test(raw)) {
    throw new Error("Ungültiger Username (erlaubt: a-z, 0-9, . _ -)");
  }


  return `https://${raw}.${DEFAULT_POD_DOMAIN}/profile/card#me`;
}

export default function NewFriendsPanel({ webId, podUrl, solidFetch, refreshKey }) {
  const [input, setInput] = useState("");
  const [friends, setFriends] = useState([]);
  const [mutualMap, setMutualMap] = useState({});
  const [accessMap, setAccessMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  // for subrouting
  const [subView, setSubView] = useState("list"); // "list" or "activities"
  const [activeFriendId, setActiveFriendId] = useState(null);
  const [friendActivities, setFriendActivities] = useState([]);
  const [activeFriendURL, setActiveFriendURL] = useState("");

  async function refreshFriends() {
    if (!podUrl || !solidFetch) return;
    setLoading(true);
    setMsg("");

    try {
      // 1) Load list of friends
      const list = await getFriends({ podUrl, fetch: solidFetch });
      setFriends(list);

      // 2) For each friend, check mutual + access in parallel
      const accessEntries = await Promise.all(
        list.map(async (fid) => {
          try {
            const res = await checkFriendActivitiesAccess({
              myWebId: webId,
              friendWebId: fid,
              fetch: solidFetch,
            });
            // res expected like: { mutual: boolean, access: boolean, reason?: string }
            return [fid, res];
          } catch (e) {
            return [
              fid,
              { mutual: false, access: false, reason: e.message || "Failed to fetch" },
            ];
          }
        })
      );

      const accessMapObj = Object.fromEntries(accessEntries);
      const mutualMapObj = Object.fromEntries(
        accessEntries.map(([fid, res]) => [fid, !!res.mutual])
      );

      setAccessMap(accessMapObj);
      setMutualMap(mutualMapObj);
    } catch (e) {
      setMsg(e.message || "Failed to refresh friends");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podUrl, webId, solidFetch, refreshKey]);

  useEffect(() => {
    async function handleHashChange() {
      const hash = window.location.hash || "";

      if (!hash.startsWith("#/friends")) {
        return;
      }

      // Split "#/friends?friend=..." into ["#/friends", "friend=..."]
      const [, queryString] = hash.split("?");
      if (!queryString) {
        // No friend selected then show list view
        setSubView("list");
        setActiveFriendId(null);
        setFriendActivities([]);
        setActiveFriendURL("");
        return;
      }

      const params = new URLSearchParams(queryString);
      const friend = params.get("friend");

      if (!friend) {
        setSubView("list");
        setActiveFriendId(null);
        setFriendActivities([]);
        setActiveFriendURL("");
        return;
      }

      const fid = decodeURIComponent(friend);

      // Switch view + remember which friend
      setSubView("activities");
      setActiveFriendId(fid);

      // Load their activities
      setLoading(true);
      setMsg("");
      try {
        const friendPodUrl = await PodStorage.getPodUrl(fid, solidFetch);
        setActiveFriendURL(friendPodUrl);

        const activities = await listActivitiesFromIndex({
          fetch: solidFetch,
          podUrl: friendPodUrl,
        });

        setFriendActivities(activities || []);
      } catch (err) {
        console.error("Failed to load friend activities:", err);
        setMsg(err.message || "Failed to load friend activities");
        setFriendActivities([]);
      } finally {
        setLoading(false);
      }
    }

    handleHashChange();
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [solidFetch]);

  async function onAddFriend() {
    if (!input.trim()) return;
    setLoading(true);
    setMsg("");

    try {
      // ✅ Username oder volle WebID akzeptieren
      const resolvedWebId = normalizeFriendWebId(input);

      const addedId = await addFriend({
        podUrl,
        friendWebId: resolvedWebId,
        fetch: solidFetch,
      });

      await grantFitnessReadToFriend({
        podUrl,
        friendWebId: addedId,
        fetch: solidFetch,
      });

      setInput("");
      await refreshFriends();
      setMsg("Friend added + access granted. Ask them to add you back.");
    } catch (e) {
      setMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function onCheckAccess(fid) {
    setLoading(true);
    setMsg("");
    try {
      const res = await checkFriendActivitiesAccess({
        myWebId: webId,
        friendWebId: fid,
        fetch: solidFetch,
      });
      setMutualMap((m) => ({ ...m, [fid]: res.mutual }));
      setAccessMap((a) => ({ ...a, [fid]: res }));
    } catch (e) {
      setAccessMap((a) => ({
        ...a,
        [fid]: { mutual: mutualMap[fid], access: false, reason: e.message },
      }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      {/* ---- LIST VIEW ---- */}
      {subView === "list" && (
        <>
          {/* 1) RECENT ACTIVITIES */}
          <div className="friends-card">
            <FriendActivitiesDashboard
              webId={webId}
              podUrl={podUrl}
              solidFetch={solidFetch}
              refreshKey={refreshKey}
            />
          </div>

          {/* 2) ADD A FRIEND */}
          <div className="friends-card">
            <div className="friends-header">
              <h2>Add a friend</h2>
              <button disabled={loading} onClick={refreshFriends}>
                Refresh
              </button>
            </div>

            <div className="friends-hint">
              Instructions to adding a new friend:
              <ol>
                <li>
                  Enter just the <b>username</b> (e.g. <code>testfriend01</code>) or paste a full WebID.
                </li>
                <li>Your friend adds you back.</li>
                <li>
                  Both share <code>/private/fitness/</code> read access with each other.
                </li>
                <li>Then “Mutual” + “Can access activities” turn green.</li>
              </ol>
            </div>

            <div className="friends-add">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Username (z.B. testfriend01) oder komplette WebID..."
              />
              <button disabled={loading} onClick={onAddFriend}>
                Add Friend
              </button>
            </div>

            {msg && <div className="friends-msg">{msg}</div>}
          </div>

          {/* 3) CONFIRMED FRIENDS */}
          <div className="friends-card">
            <div className="friends-header">
              <h2>Confirmed friends</h2>

              {loading && (
                <div className="friends-loading">
                  <div className="spinner"></div>
                  <span>Checking friends…</span>
                </div>
              )}

              <button disabled={loading} onClick={refreshFriends}>
                Refresh
              </button>
            </div>

            <ul className="friends-list">
              {friends
                .filter((fid) => mutualMap[fid] === true)
                .map((fid) => {
                  const access = accessMap[fid];

                  return (
                    <li key={fid} className="friend-row">
                      <div className="friend-id">{fid}</div>

                      <div className="badge ok">Mutual ✅</div>

                      <div className={`badge ${access?.access ? "ok" : "warn"}`}>
                        {access
                          ? access.access
                            ? "Can access activities ✅"
                            : "No access ❌"
                          : "Access unknown"}
                      </div>

                      <div className="badge">
                        <button
                          className="small-btn"
                          onClick={() => {
                            window.location.hash =
                              "#/friends?friend=" + encodeURIComponent(fid);
                          }}
                          disabled={!access?.access || loading}
                        >
                          See activities
                        </button>
                      </div>

                      {access?.reason && (
                        <div className="friend-reason">{access.reason}</div>
                      )}
                    </li>
                  );
                })}

              {friends.filter((fid) => mutualMap[fid] === true).length === 0 && (
                <li className="friend-empty">No confirmed friends.</li>
              )}
            </ul>
          </div>

          {/* 4) PENDING REQUESTS */}
          <div className="friends-card">
            <div className="friends-header">
              <h2>Pending requests</h2>

              {loading && (
                <div className="friends-loading">
                  <div className="spinner"></div>
                  <span>Checking friends…</span>
                </div>
              )}

              <button disabled={loading} onClick={refreshFriends}>
                Refresh
              </button>
            </div>

            <ul className="friends-list">
              {friends
                .filter((fid) => mutualMap[fid] === false)
                .map((fid) => {
                  const access = accessMap[fid];

                  return (
                    <li key={fid} className="friend-row">
                      <div className="friend-id">{fid}</div>

                      <div className="badge warn">Not mutual ⏳</div>

                      <div className={`badge ${access?.access ? "ok" : "warn"}`}>
                        {access
                          ? access.access
                            ? "Can access activities ✅"
                            : "No access ❌"
                          : "Access unknown"}
                      </div>

                      {access?.reason && (
                        <div className="friend-reason">{access.reason}</div>
                      )}

                      {/* optional: if you want a manual access check per friend later:
                          <button className="small-btn" onClick={() => onCheckAccess(fid)} disabled={loading}>
                            Check access
                          </button>
                      */}
                    </li>
                  );
                })}

              {friends.filter((fid) => mutualMap[fid] === false).length === 0 && (
                <li className="friend-empty">No pending requests.</li>
              )}
            </ul>
          </div>
        </>
      )}

      {/* ---- ACTIVITIES VIEW ---- */}
      {subView === "activities" && (
        <div>
          <div className="friends-header">
            <h2>Activities for:</h2>
            <span className="friend-id" style={{ flex: 1, marginLeft: 8 }}>
              {activeFriendId}
            </span>

            <button
              className="small-btn"
              onClick={() => {
                window.location.hash = "#/friends";
              }}
            >
              ← Back to friends
            </button>
          </div>

          {loading && (
            <div className="friends-loading">
              <div className="spinner"></div>
              <span>Loading activities…</span>
            </div>
          )}

          {!loading && friendActivities.length === 0 && (
            <div className="friend-empty">No activities found.</div>
          )}

          {!loading && friendActivities.length > 0 && (
            <RecentActivities
              refreshKey={refreshKey}
              podUrl={activeFriendURL}
              solidFetch={solidFetch}
            />
          )}

          {msg && <div className="friends-msg">{msg}</div>}
        </div>
      )}
    </div>
  );
}
