import fs from 'fs';
import path from 'path';
import { ensureDirectoryExists, safelyResolveOutputPath } from './utils';
import type { ExtractSourcesOptions, ExtractSourcesResult } from './types';

/**
 * Extract original source files from sourcemaps.
 */
export function extractSourcesFromMaps(
  options: ExtractSourcesOptions,
): ExtractSourcesResult {
  ensureDirectoryExists(options.mapsDirectory);
  ensureDirectoryExists(options.outputDirectory);

  const mapFileNames = fs
    .readdirSync(options.mapsDirectory)
    .filter((fileName) => fileName.endsWith('.map'));

  let mapsProcessed = 0;
  let filesWritten = 0;
  let mapsWithoutSourcesContent = 0;

  for (const mapFileName of mapFileNames) {
    const fullMapPath = path.join(options.mapsDirectory, mapFileName);

    let parsedMap: any;

    try {
      parsedMap = JSON.parse(fs.readFileSync(fullMapPath, 'utf8'));
    } catch {
      continue;
    }

    if (
      !parsedMap.sourcesContent ||
      !Array.isArray(parsedMap.sourcesContent) ||
      parsedMap.sourcesContent.length === 0
    ) {
      mapsWithoutSourcesContent++;
      continue;
    }

    const sources: string[] = Array.isArray(parsedMap.sources)
      ? parsedMap.sources
      : [];

    sources.forEach((sourcePath, index) => {
      const fileContent = parsedMap.sourcesContent[index];

      if (typeof fileContent !== 'string') return;

      const resolvedOutputPath = safelyResolveOutputPath(
        options.outputDirectory,
        sourcePath,
      );

      if (!resolvedOutputPath) return;

      ensureDirectoryExists(path.dirname(resolvedOutputPath));
      fs.writeFileSync(resolvedOutputPath, fileContent, 'utf8');

      filesWritten++;
    });

    mapsProcessed++;
  }

  return {
    totalMapFiles: mapFileNames.length,
    mapsProcessed,
    filesWritten,
    mapsWithoutSourcesContent,
  };
}
