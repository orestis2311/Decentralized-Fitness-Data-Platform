/**
 * AchievementsStorage Service
 * Storing and retrieving achievements from Solid Pod
 */

import {
  getSolidDataset,
  saveSolidDatasetAt,
  createSolidDataset,
  setThing,
  buildThing,
  createThing,
  getThing,
  getUrlAll,
  getStringNoLocale,
  getDatetime,
  getBoolean,
} from '@inrupt/solid-client';
import { DCTERMS, RDF } from '@inrupt/vocab-common-rdf';

const FITNESS_VOCAB = 'http://example.org/fitness#';

/**
 * Save unlocked achievements to the pod
 * @param {string} podUrl - The users pod url
 * @param {string} webId - The users Webid
 * @param {Array} unlockedAchievements - Array of unlocked achievement objects
 * @param {Function} fetch - Authenticated fetch function
 * @returns {Promise<void>}
 */
export async function saveAchievements(podUrl, webId, unlockedAchievements, fetch) {
    const achievementsUrl = `${podUrl}/public/achievements.ttl`;
    
    let dataset = createSolidDataset();// Create a new dataset

    let collectionThing = buildThing(createThing({ name: '' }))// Create collection thing
      .addUrl(RDF.type, `${FITNESS_VOCAB}AchievementCollection`)
      .addStringNoLocale(DCTERMS.title, 'User Achievements')
      .addUrl(DCTERMS.creator, webId)
      .addDatetime(DCTERMS.modified, new Date())
      .build();

    dataset = setThing(dataset, collectionThing);

    // Add each achievement
    for (let i = 0; i < unlockedAchievements.length; i++) {
      const achievement = unlockedAchievements[i];
      const achievementName = `achievement${i + 1}`;
      const achievementUrl = `${achievementsUrl}#${achievementName}`;
      const achievementType = `${FITNESS_VOCAB}Achievement`;

      const achievementThing = buildThing(createThing({ name: achievementName }))
        .addUrl(RDF.type, achievementType)
        .addStringNoLocale(`${FITNESS_VOCAB}achievementId`, achievement.id)
        .addStringNoLocale(`${FITNESS_VOCAB}achievementTitle`, achievement.title)
        .addStringNoLocale(`${FITNESS_VOCAB}achievementDescription`, achievement.description)
        .addStringNoLocale(`${FITNESS_VOCAB}achievementCategory`, achievement.category)
        .addStringNoLocale(`${FITNESS_VOCAB}achievementIcon`, achievement.icon)
        .addDatetime(`${FITNESS_VOCAB}unlockedAt`, new Date(achievement.unlockedAt))
        .addBoolean(`${FITNESS_VOCAB}isUnlocked`, true)
        .addUrl(`${FITNESS_VOCAB}earnedBy`, webId)
        .build();


      dataset = setThing(dataset, achievementThing);

     collectionThing = buildThing(collectionThing)//add a link from the collection to this achievement
        .addUrl(`${FITNESS_VOCAB}hasAchievement`, achievementUrl)
        .build();
    };
    
    dataset = setThing(dataset, collectionThing);// Update collection with links
    await saveSolidDatasetAt(achievementsUrl, dataset, { fetch });// Save to pod

    
  } 


/**
 * Load achievements from the pod
 * @param {string} podUrl - The users pod url
 * @param {Function} fetch - Authenticated fetch function
 * @returns {Promise<Array>} Array of achievement objects
 */
export async function loadAchievements(podUrl, fetch) {
  const achievementsUrl = `${podUrl}/public/achievements.ttl`;
  const dataset = await getSolidDataset(achievementsUrl, { fetch });
  const achievements = [];

  // Get collection thing to find all achievements
  const collectionThing = getThing(dataset, `${achievementsUrl}#`);

  if (!collectionThing){
    return achievements;
  }

  const achievementUrls = getUrlAll(collectionThing, `${FITNESS_VOCAB}hasAchievement`);

  for (let i = 0; i < achievementUrls.length; i++){
    const achievementThing = getThing(dataset, achievementUrls[i]);
    if (!achievementThing){
      continue;
    }
    const unlockedAtDate = getDatetime(achievementThing, `${FITNESS_VOCAB}unlockedAt`);

    achievements.push({
      id: getStringNoLocale(achievementThing, `${FITNESS_VOCAB}achievementId`),
      title: getStringNoLocale(achievementThing, `${FITNESS_VOCAB}achievementTitle`),
      description: getStringNoLocale(achievementThing, `${FITNESS_VOCAB}achievementDescription`),
      category: getStringNoLocale(achievementThing, `${FITNESS_VOCAB}achievementCategory`),
      icon: getStringNoLocale(achievementThing, `${FITNESS_VOCAB}achievementIcon`),
      unlockedAt: unlockedAtDate ? unlockedAtDate.toISOString() : undefined,
      unlocked: getBoolean(achievementThing, `${FITNESS_VOCAB}isUnlocked`) || false
    });
  }
  return achievements;
}






/**
 * Update achievements based on current activities
 * Calculates unlocked achievements and saves them to the pod
 * @param {string} podUrl - The users pod url
 * @param {string} webId - The users Webid
 * @param {Array} activities - Array of activity objects
 * @param {Function} calculateUnlockedAchievements - Function to calculate achievements
 * @param {Function} fetch - Authenticated fetch function
 * @returns {Promise<Array>} Updated array of unlocked achievements
 */
export async function updateAchievements(podUrl, webId, activities, calculateUnlockedAchievements, fetch) {
    const unlockedAchievements = calculateUnlockedAchievements(activities);
    await saveAchievements(podUrl, webId, unlockedAchievements, fetch);
    return unlockedAchievements;
}
