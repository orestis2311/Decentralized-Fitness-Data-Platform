import {
  getSolidDataset,
  getThing,
  getUrlAll,
  saveFileInContainer,
  getSourceUrl,
  getContainedResourceUrlAll,
  createContainerAt
} from '@inrupt/solid-client';


// const FITNESS_VOCAB = 'http://example.org/fitness#';

class PodStorageService {
  constructor() {
    this.fitnessPath = '/private/fitness/';
    // this.indexPath = '/private/fitness/index.ttl';
  }

  normalizeUrl(url) {
    return url.replace(/\/+$/, '');
  }


/**
* Get the base URL of the user's Pod from their WebID
*/
  async getPodUrl(webId, fetch) {
    try {
      const profileDataset = await getSolidDataset(webId, { fetch });
      const profileThing = getThing(profileDataset, webId);

      // Try to get storage location
      const storage = getUrlAll(profileThing, 'http://www.w3.org/ns/pim/space#storage');
      if (storage && storage.length > 0) return this.normalizeUrl(storage[0]);

      // Fallback: extract from WebID
      const url = new URL(webId);
      return this.normalizeUrl(`${url.protocol}//${url.host}`);
    } catch (error) {
      console.error('Error getting Pod URL:', error);

      // Fallback: extract from WebID
      const url = new URL(webId);
      return this.normalizeUrl(`${url.protocol}//${url.host}`);
    }
  }



  /**
   * Ensure a container exists at the given URL
   */
  async ensureContainer(containerUrl, fetch) {
    try {
      await getSolidDataset(containerUrl, { fetch });
      console.log('Container exists:', containerUrl);
      return true;
    } catch (error) {
      if (error.statusCode === 404) {
        console.log('Creating container:', containerUrl);
        try {
          await createContainerAt(containerUrl, { fetch });
          console.log('Container created successfully:', containerUrl);
          return true;
        } catch (createError) {
          console.error('Error creating container:', createError);
          return false;
        }
      } else {
        console.error('Error checking container:', error);
        return false;
      }
    }
  }


  /**
   * Ensure the fitness directory exists
   */
  async ensureFitnessDirectory(podUrl, fetch) {
    const privateUrl = `${podUrl}/private/`;
    const privateExists = await this.ensureContainer(privateUrl, fetch);
    if (!privateExists) {
      throw new Error('Could not access or create /private/ directory. Please check your Pod permissions.');
    }

    const fitnessUrl = `${podUrl}${this.fitnessPath}`;
    const fitnessExists = await this.ensureContainer(fitnessUrl, fetch);
    if (!fitnessExists) {
      throw new Error('Could not create /private/fitness/ directory. Please check your Pod permissions.');
    }

    console.log('Fitness directory ready:', fitnessUrl);
  }




  /**
   * Generate filename for activity with counter
   * Format: activitytype-YYYY-MM-DD-count.ttl
   * Example: run-2025-04-29-1.ttl
   */

  async generateFilename(activityType, timestamp, podUrl, fetch) {
    const date = new Date(timestamp);
    const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
    const type = activityType.toLowerCase().replace(/\s+/g, '');
    const basePattern = `${type}-${dateStr}`;

    // Get existing files to determine the next count
    try {
      const containerUrl = `${podUrl}${this.fitnessPath}`;
      const dataset = await getSolidDataset(containerUrl, { fetch });
      const containedUrls = getContainedResourceUrlAll(dataset);


      // Filter files matching this activity type and date
      const matchingFiles = containedUrls.filter(url => {
        const filename = url.split('/').pop();
        return filename.startsWith(basePattern) && filename.endsWith('.ttl');
      });


      // Extract counts and find the maximum
      const counts = matchingFiles.map(url => {
        const filename = url.split('/').pop();
        const match = filename.match(new RegExp(`${basePattern}-(\\d+)\\.ttl$`));
        return match ? parseInt(match[1], 10) : 0;
      });

      const nextCount = counts.length > 0 ? Math.max(...counts) + 1 : 1;
      return `${basePattern}-${nextCount}.ttl`;
    } catch (error) {
      console.log('Using default count (1) due to:', error.message);
      return `${basePattern}-1.ttl`;
    }
  }

  /**
   * Prepend minimal dc metadata to the TTL body
   */
  addMetadataToTtl(ttlContent, metadata, webId) {
    const docMetadata = `
@prefix dcterms: <http://purl.org/dc/terms/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<#> dcterms:creator <${webId}> ;
    dcterms:created "${new Date().toISOString()}"^^xsd:dateTime ;
    dcterms:title "${metadata.title || 'Fitness Activity'}" .

`;
    return docMetadata + ttlContent;
  }

  /**
   * Upload a single activity file to /private/fitness/
   */
  async uploadActivity(podUrl, webId, ttlContent, activityMetadata, fetch) {
    try {
      console.log('Starting Pod upload...');
      await this.ensureFitnessDirectory(podUrl, fetch);

      const filename = await this.generateFilename(
        activityMetadata.type || 'activity',
        activityMetadata.timestamp || new Date().toISOString(),
        podUrl,
        fetch
      );

      const enrichedTtl = this.addMetadataToTtl(ttlContent, activityMetadata, webId);

      const containerUrl = `${podUrl}${this.fitnessPath}`;
      const file = new Blob([enrichedTtl], { type: 'text/turtle' });

      const savedFile = await saveFileInContainer(
        containerUrl,
        file,
        {
          slug: filename.replace('.ttl', ''),
          contentType: 'text/turtle',
          fetch
        }
      );

      const fileUrl = getSourceUrl(savedFile);
      console.log('Activity uploaded successfully to:', fileUrl);

      return { url: fileUrl, filename };
    } catch (error) {
      console.error('Error uploading activity:', error);
      console.error('Error details:', {
        message: error.message,
        statusCode: error.statusCode,
        response: error.response
      });
      throw error;
    }
  }
}

export default new PodStorageService();
 