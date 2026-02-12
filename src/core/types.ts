/**
 * Options for downloading remote sourcemaps.
 */
export type FetchMapsOptions = {
  assetsDirectory: string;
  mapsDirectory: string;
  concurrency?: number;
};

/**
 * Result summary of the fetch operation.
 */
export type FetchMapsResult = {
  totalJsFiles: number;
  remoteMapsDetected: number;
  mapsDownloaded: number;
  mapsFailed: number;
  mapsSkipped: number;
  failures: Array<{
    fileName: string;
    url: string;
    errorMessage: string;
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
