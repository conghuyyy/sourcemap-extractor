import fs from 'fs';
import path from 'path';
import { extractSourceMapUrl, getUrlOrigin } from './utils';

/**
 * List every origin seen in the sourcemap URLs, most used first.
 *
 * A bundle is normally served from one host. When some chunks point
 * somewhere else, that host is usually a stale one left in the build, so the
 * other origins here are the candidates to retry against.
 */
function collectOrigins(mapUrls: string[]): string[] {
  const counts = new Map<string, number>();

  for (const mapUrl of mapUrls) {
    const origin = getUrlOrigin(mapUrl);
    if (origin) {
      counts.set(origin, (counts.get(origin) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([origin]) => origin);
}

/**
 * Scan a directory for JS files and detect remote sourcemap URLs.
 */
export function scanForRemoteSourceMaps(assetsDirectory: string) {
  if (!fs.existsSync(assetsDirectory)) {
    return {
      totalJsFiles: 0,
      detectedMaps: [],
      skippedFiles: 0,
      observedOrigins: [] as string[],
    };
  }

  const jsFiles = fs
    .readdirSync(assetsDirectory)
    .filter((fileName) => fileName.endsWith('.js'));

  const detectedMaps: Array<{ fileName: string; mapUrl: string }> = [];
  let skippedFiles = 0;

  for (const fileName of jsFiles) {
    const fullPath = path.join(assetsDirectory, fileName);
    const fileContent = fs.readFileSync(fullPath, 'utf8');

    const sourceMapUrl = extractSourceMapUrl(fileContent);

    if (!sourceMapUrl || !sourceMapUrl.startsWith('http')) {
      skippedFiles++;
      continue;
    }

    detectedMaps.push({ fileName, mapUrl: sourceMapUrl });
  }

  return {
    totalJsFiles: jsFiles.length,
    detectedMaps,
    skippedFiles,
    observedOrigins: collectOrigins(detectedMaps.map((m) => m.mapUrl)),
  };
}
