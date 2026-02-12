import fs from 'fs';
import path from 'path';
import { extractSourceMapUrl } from './utils';

/**
 * Scan a directory for JS files and detect remote sourcemap URLs.
 */
export function scanForRemoteSourceMaps(assetsDirectory: string) {
  if (!fs.existsSync(assetsDirectory)) {
    return { totalJsFiles: 0, detectedMaps: [], skippedFiles: 0 };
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
  };
}
