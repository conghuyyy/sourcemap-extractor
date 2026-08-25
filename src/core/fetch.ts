import fs from 'fs';
import path from 'path';
import pLimit from 'p-limit';
import {
  ensureDirectoryExists,
  downloadRemoteFile,
  getUrlOrigin,
  rebaseUrlOntoOrigin,
} from './utils';
import { scanForRemoteSourceMaps } from './scan';
import type { FetchMapsOptions, FetchMapsResult } from './types';

/**
 * Download all remote sourcemaps referenced in JS assets.
 *
 * Bundlers sometimes bake an absolute sourceMappingURL pointing at a host
 * that no longer serves the file. The map is usually still there on another
 * host the same bundle uses, so a failed download is retried with the same
 * path against every other origin we saw.
 */
export async function fetchSourceMaps(
  options: FetchMapsOptions,
): Promise<FetchMapsResult> {
  const concurrencyLimit = options.concurrency ?? 8;

  ensureDirectoryExists(options.mapsDirectory);

  const scanResult = scanForRemoteSourceMaps(options.assetsDirectory);
  const limiter = pLimit(concurrencyLimit);

  // An explicit --base-url is tried before the origins seen in the assets.
  const explicitOrigin = options.fallbackBaseUrl
    ? getUrlOrigin(options.fallbackBaseUrl)
    : null;

  const fallbackOrigins = [
    ...new Set(
      explicitOrigin
        ? [explicitOrigin, ...scanResult.observedOrigins]
        : scanResult.observedOrigins,
    ),
  ];

  let mapsDownloaded = 0;
  let mapsFailed = 0;
  let mapsRecovered = 0;

  const failures: FetchMapsResult['failures'] = [];

  await Promise.all(
    scanResult.detectedMaps.map(({ fileName, mapUrl }) =>
      limiter(async () => {
        const outputMapPath = path.join(
          options.mapsDirectory,
          `${fileName}.map`,
        );

        let firstErrorMessage: string;

        try {
          const mapBytes = await downloadRemoteFile(mapUrl);
          fs.writeFileSync(outputMapPath, mapBytes);
          mapsDownloaded++;
          return;
        } catch (error: any) {
          firstErrorMessage = String(error?.message || error);
        }

        const fallbackAttempts: Array<{ url: string; errorMessage: string }> =
          [];

        for (const origin of fallbackOrigins) {
          const retryUrl = rebaseUrlOntoOrigin(mapUrl, origin);

          // null means it resolves to the URL we already tried.
          if (!retryUrl) {
            continue;
          }

          try {
            const mapBytes = await downloadRemoteFile(retryUrl);
            fs.writeFileSync(outputMapPath, mapBytes);
            mapsDownloaded++;
            mapsRecovered++;
            return;
          } catch (error: any) {
            fallbackAttempts.push({
              url: retryUrl,
              errorMessage: String(error?.message || error),
            });
          }
        }

        mapsFailed++;
        failures.push({
          fileName,
          url: mapUrl,
          errorMessage: firstErrorMessage,
          fallbackAttempts,
        });
      }),
    ),
  );

  return {
    totalJsFiles: scanResult.totalJsFiles,
    remoteMapsDetected: scanResult.detectedMaps.length,
    mapsDownloaded,
    mapsFailed,
    mapsRecovered,
    mapsSkipped: scanResult.skippedFiles,
    fallbackOrigins,
    failures,
  };
}
