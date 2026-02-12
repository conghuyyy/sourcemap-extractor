import fs from 'fs';
import path from 'path';
import pLimit from 'p-limit';
import { ensureDirectoryExists, downloadRemoteFile } from './utils';
import { scanForRemoteSourceMaps } from './scan';
import type { FetchMapsOptions, FetchMapsResult } from './types';

/**
 * Download all remote sourcemaps referenced in JS assets.
 */
export async function fetchSourceMaps(
  options: FetchMapsOptions,
): Promise<FetchMapsResult> {
  const concurrencyLimit = options.concurrency ?? 8;

  ensureDirectoryExists(options.mapsDirectory);

  const scanResult = scanForRemoteSourceMaps(options.assetsDirectory);
  const limiter = pLimit(concurrencyLimit);

  let mapsDownloaded = 0;
  let mapsFailed = 0;

  const failures: FetchMapsResult['failures'] = [];

  await Promise.all(
    scanResult.detectedMaps.map(({ fileName, mapUrl }) =>
      limiter(async () => {
        const outputMapPath = path.join(
          options.mapsDirectory,
          `${fileName}.map`,
        );

        try {
          const mapBytes = await downloadRemoteFile(mapUrl);
          fs.writeFileSync(outputMapPath, mapBytes);
          mapsDownloaded++;
        } catch (error: any) {
          mapsFailed++;
          failures.push({
            fileName,
            url: mapUrl,
            errorMessage: String(error?.message || error),
          });
        }
      }),
    ),
  );

  return {
    totalJsFiles: scanResult.totalJsFiles,
    remoteMapsDetected: scanResult.detectedMaps.length,
    mapsDownloaded,
    mapsFailed,
    mapsSkipped: scanResult.skippedFiles,
    failures,
  };
}
