import React, { useState, useEffect, useMemo } from 'react';
import './Achievements.css';
import { listActivitiesFromIndex } from '../../services/Activities';
import {
  ACHIEVEMENT_DEFINITIONS,
  calculateUnlockedAchievements,
  filterActivitiesByMonth,
  calculateTotalDistance,
  calculateTotalDuration
} from '../../services/Achievements';
import {
  updateAchievements,
  loadFriendAchievements,
} from '../../services/AchievementsStorage';
import { getFriends, getFriendPodUrl } from '../../services/Friends';
import { showAchievementNotification } from '../../services/NotificationService';


// Helper function to extract username from pod URL
function extractNameFromUrl(url) {
  try {
    const urlObj = new URL(url);
    // Extract subdomain (e.g., "testfriend01" from "testfriend01.datapod.igrant.io")
    const hostname = urlObj.hostname;
    const subdomain = hostname.split('.')[0];
    return subdomain || 'Unknown Friend';
  } catch (err) {
    return 'Unknown Friend';
  }
}

export default function Achievements({ podUrl, solidFetch, refreshKey, webId }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Friends' achievements state
  const [friendsAchievements, setFriendsAchievements] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);

  // Month filter state
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [filterByMonth, setFilterByMonth] = useState(false);

  // Load activities and achievements
  useEffect(() => {
    if (!podUrl || !solidFetch) {
      setLoading(false);
      return;
    }

    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        //Load activities from index
        const activitiesList = await listActivitiesFromIndex({
          fetch: solidFetch,
          podUrl: podUrl
        });

        setActivities(activitiesList);

        // Update achievements and detect newly unlocked ones
        const userId = podUrl.replace(/\/$/, '') + '/profile/card#me';
        const result = await updateAchievements(
          podUrl,
          userId,
          activitiesList,
          calculateUnlockedAchievements,
          solidFetch
        );

        // Show notifications for newly unlocked achievements
        if (result.newlyUnlocked && result.newlyUnlocked.length > 0) {
          // Show notifications with a delay between each
          result.newlyUnlocked.forEach((achievement, index) => {
            setTimeout(() => {
              showAchievementNotification(achievement);
            }, index * 500); // 500ms delay between notifications
          });
        }
      } catch (err) {
        console.error('Error loading achievements:', err);
        setError(err.message || 'Failed to load achievements');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [podUrl, solidFetch, refreshKey, webId]);

  // Load friends' achievements
  useEffect(() => {
    if (!podUrl || !solidFetch) {
      return;
    }

    async function loadFriendsData() {
      try {
        setLoadingFriends(true);

        // Get list of friends
        const friendWebIds = await getFriends({ podUrl, fetch: solidFetch });
        console.log('[Friends Achievements] Found friends:', friendWebIds);

        if (friendWebIds.length === 0) {
          console.log('[Friends Achievements] No friends found');
          setFriendsAchievements([]);
          return;
        }

        // Fetch achievements for each friend
        const friendsData = [];
        for (const friendWebId of friendWebIds) {
          try {
            console.log(`[Friends Achievements] Processing friend: ${friendWebId}`);
            const friendPodUrl = await getFriendPodUrl({
              friendWebId,
              fetch: solidFetch
            });
            console.log(`[Friends Achievements] Friend pod URL: ${friendPodUrl}`);

            if (!friendPodUrl) {
              console.log(`[Friends Achievements] No pod URL found for ${friendWebId}`);
              continue;
            }

            // Extract friend name from pod URL
            const friendName = extractNameFromUrl(friendPodUrl);

            const achievements = await loadFriendAchievements(
              friendPodUrl,
              solidFetch
            );
            console.log(`[Friends Achievements] Loaded ${achievements.length} achievements for ${friendWebId}`);

            // Include all friends, even with 0 achievements
            friendsData.push({
              webId: friendWebId,
              podUrl: friendPodUrl,
              name: friendName,
              achievements: achievements
            });
          } catch (err) {
            console.error(`Failed to load achievements for ${friendWebId}:`, err);
          }
        }

        console.log('[Friends Achievements] Total friends with achievements:', friendsData.length);
        setFriendsAchievements(friendsData);
      } catch (err) {
        console.error('Error loading friends achievements:', err);
      } finally {
        setLoadingFriends(false);
      }
    }

    loadFriendsData();
  }, [podUrl, solidFetch, refreshKey]);

  // Filter activities by month 
  const filteredActivities = useMemo(() => {
    if (filterByMonth){
      return filterActivitiesByMonth(activities, selectedYear, selectedMonth);
    }
    return activities;
  }, [activities, filterByMonth, selectedYear, selectedMonth]);



  // Calculate total distance and duration for the filtered time 
  const totals = useMemo(() => {
    const totalDistance = calculateTotalDistance(filteredActivities);
    const totalDuration = calculateTotalDuration(filteredActivities);

    return {
      distance: (totalDistance / 1000).toFixed(2), 
      duration: (totalDuration / 3600).toFixed(2) 
    };
  }, [filteredActivities]);




  // Calculate achievements with progress (based on all activities)
  const achievementsWithProgress = useMemo(() => {
    const unlockedAchievements = calculateUnlockedAchievements(activities);

    const unlockedById = new Map();
    for (const unlocked of unlockedAchievements) {
      unlockedById.set(unlocked.id, unlocked);
    }

    const result = [];

    for (const achievement of ACHIEVEMENT_DEFINITIONS) {
      const isUnlocked = achievement.checkCriteria(activities);
      const progress = achievement.getProgress(activities);

      const unlockedInfo = unlockedById.get(achievement.id);
      const unlockedAt = unlockedInfo ? unlockedInfo.unlockedAt:null;

      let progressPercentage = 0;
      if (achievement.target > 0) {
        progressPercentage = (progress/achievement.target)*100;
        if (progressPercentage >100){
          progressPercentage = 100;
        }
      }

      result.push({
        ...achievement,
        unlocked: isUnlocked,
        unlockedAt: unlockedAt,
        progress: progress,
        progressPercentage: progressPercentage
      });
    }

  return result;
}, [activities]);



  // Get available years 
  const availableYears = useMemo(() => {
    const startYear = 2016;
    const currentYear = new Date().getFullYear();

    const years=[];
    for (let year = currentYear; year >= startYear; year--){
      years.push(year);
    }

    return years;
  }, []);




  
  if (loading) {
    return <div className="achievements-container">Loading achievements...</div>;
  }

  if (error) {
    return (
      <div className="achievements-container">
        <div className="error-message">Error loading achievements: {error}</div>
      </div>
    );
  }

  return (
    <div className="achievements-container">
      {/* Header */}
      <div className="achievements-header">
        <h1> Your Progress </h1>
        <p>Milestones you’ve reached and goals ahead</p>
      </div>

      {/* Month Filter */}
      <div className="filter-section">
        <h3>Monthly Statistics</h3>
        <div className="filter-controls">
          <label>
            <input
              type="checkbox"
              checked={filterByMonth}
              onChange={(e) => setFilterByMonth(e.target.checked)}
            />
            View stats for a specific month
          </label>

          {filterByMonth && (
            <>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              >
                {availableYears.map(year => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              >
                <option value="1">January</option>
                <option value="2">February</option>
                <option value="3">March</option>
                <option value="4">April</option>
                <option value="5">May</option>
                <option value="6">June</option>
                <option value="7">July</option>
                <option value="8">August</option>
                <option value="9">September</option>
                <option value="10">October</option>
                <option value="11">November</option>
                <option value="12">December</option>
              </select>
            </>
          )}
        </div>

        {/* Total Distance and Duration from Index */}
        {filterByMonth && (
          <div className="totals-display">
            <p><strong>Total Distance:</strong> {totals.distance} km</p>
            <p><strong>Total Duration:</strong> {totals.duration} hours</p>
          </div>
        )}
      </div>

      {/* Achievement Collection */}
      <div className="collection-section">
        <h2 className="section-title">ACHIEVEMENT COLLECTION</h2>

        <div className="achievements-grid">
          {achievementsWithProgress.map(achievement => (
            <div
              key={achievement.id}
              className={`achievement-card ${achievement.unlocked ? 'unlocked' : 'locked'}`}
            >
              <div className="achievement-icon-large">{achievement.icon}</div>
              <div className="achievement-details">
                <h3 className="achievement-title">{achievement.title}</h3>
                <p className="achievement-desc">{achievement.description}</p>
                <p className="achievement-category">Category: {achievement.category}</p>

                {achievement.unlocked && achievement.unlockedAt ? (
                  <span className="unlocked-badge">
                    UNLOCKED: {new Date(achievement.unlockedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric'
                    }).toUpperCase()}
                  </span>
                ) : (
                  <div className="progress-info">
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{ width: `${achievement.progressPercentage}%` }}
                      ></div>
                    </div>
                    <span className="progress-text">
                      Progress: {achievement.progress.toFixed(0)} / {achievement.target} {achievement.unit}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Friends' Achievements Section */}
      <div className="collection-section">
        <h2 className="section-title">FRIENDS' ACHIEVEMENTS</h2>

        {loadingFriends && (
          <div style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
            Loading friends' achievements...
          </div>
        )}

        {!loadingFriends && friendsAchievements.length === 0 && (
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
            color: '#6c757d'
          }}>
            No friends yet. Add friends to see their achievements!
          </div>
        )}

        {!loadingFriends && friendsAchievements.length > 0 && (
          <div className="friends-achievements-list">
            {friendsAchievements.map((friend) => (
              <div key={friend.webId} className="friend-achievement-item">
                <div className="friend-header">
                  <h3 className="friend-name">{friend.name}</h3>
                  <span className="friend-achievement-count">
                    {friend.achievements.length} {friend.achievements.length === 1 ? 'achievement' : 'achievements'}
                  </span>
                </div>

                {friend.achievements.length > 0 ? (
                  <div className="friend-achievements-badges">
                    {friend.achievements.map((achievement) => (
                      <div key={achievement.id} className="friend-achievement-badge">
                        <span className="achievement-icon-small">{achievement.icon}</span>
                        <div className="achievement-info-compact">
                          <span className="achievement-title-small">{achievement.title}</span>
                          <span className="achievement-date-small">
                            {new Date(achievement.unlockedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="no-achievements-text">
                    No achievements unlocked yet
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
