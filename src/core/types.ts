/**
 * Options for downloading remote sourcemaps.
 */
export type FetchMapsOptions = {
  assetsDirectory: string;
  mapsDirectory: string;
  concurrency?: number;
  /**
   * Origin to try first when the URL baked into a JS file fails. Every
   * other origin seen in the assets is tried after it.
   */
  fallbackBaseUrl?: string;
};

/**
 * Result summary of the fetch operation.
 */
export type FetchMapsResult = {
  totalJsFiles: number;
  remoteMapsDetected: number;
  mapsDownloaded: number;
  mapsFailed: number;
  /** Maps that only downloaded after retrying against the fallback origin. */
  mapsRecovered: number;
  mapsSkipped: number;
  /** Origins tried when the URL baked into a JS file failed. */
  fallbackOrigins: string[];
  failures: Array<{
    fileName: string;
    url: string;
    errorMessage: string;
    fallbackAttempts: Array<{ url: string; errorMessage: string }>;
  }>;
};

/**
 * Options for extracting sources from sourcemaps.
 */
export type ExtractSourcesOptions = {
  mapsDirectory: string;
  outputDirectory: string;
};

/**
 * Result summary of extraction.
 */
export type ExtractSourcesResult = {
  totalMapFiles: number;
  mapsProcessed: number;
  filesWritten: number;
  mapsWithoutSourcesContent: number;
};
