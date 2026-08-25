import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';

/**
 * Ensure a directory exists.
 */
export function ensureDirectoryExists(directoryPath: string) {
  fs.mkdirSync(directoryPath, { recursive: true });
}

/**
 * Extract the sourceMappingURL from JS file content.
 */
export function extractSourceMapUrl(jsFileContent: string): string | null {
  const match = jsFileContent.match(/\/\/# sourceMappingURL=(.+)\s*$/m);
  return match ? match[1].trim() : null;
}

/**
 * Prevent path traversal when reconstructing source files.
 */
export function safelyResolveOutputPath(
  rootDirectory: string,
  relativePath: string,
) {
  const sanitizedPath = (relativePath || 'unknown')
    .replace(/^webpack:\/\//, '')
    .replace(/^\/+/, '')
    .replace(/\0/g, '');

  const resolvedPath = path.resolve(rootDirectory, sanitizedPath);
  const resolvedRoot = path.resolve(rootDirectory);

  if (!resolvedPath.startsWith(resolvedRoot)) {
    return null;
  }

  return resolvedPath;
}

/**
 * Download a remote file (supports HTTP and HTTPS).
 */
export function downloadRemoteFile(url: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const httpLibrary = url.startsWith('https') ? https : http;

    httpLibrary
      .get(url, (response) => {
        if (
          response.statusCode &&
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location
        ) {
          response.resume();
          return resolve(downloadRemoteFile(response.headers.location));
        }

        if (response.statusCode !== 200) {
          // Drain the body so the socket is released back to the agent.
          response.resume();
          return reject(new Error(`HTTP ${response.statusCode}`));
        }

        const chunks: Uint8Array[] = [];

        response.on('data', (chunk) => {
          // Normalize chunk to Uint8Array
          chunks.push(
            chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk),
          );
        });

        response.on('end', () => {
          // Concatenate Uint8Arrays
          const totalLength = chunks.reduce((sum, c) => sum + c.byteLength, 0);
          const merged = new Uint8Array(totalLength);
          let offset = 0;
          for (const c of chunks) {
            merged.set(c, offset);
            offset += c.byteLength;
          }
          resolve(merged);
        });
      })
      .on('error', reject);
  });
}

/**
 * Get the origin (scheme + host + port) of a URL, or null if it is not a
 * valid http/https URL.
 */
export function getUrlOrigin(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Rebuild a URL against a different origin, keeping path and query.
 *
 * Bundlers sometimes bake an absolute sourceMappingURL pointing at a host
 * that no longer serves the file. The map is still there on the host the
 * bundle itself came from, so we retry the same path against that origin.
 */
export function rebaseUrlOntoOrigin(
  url: string,
  origin: string,
): string | null {
  try {
    const parsed = new URL(url);
    const rebased = new URL(parsed.pathname + parsed.search, origin);
    if (rebased.href === parsed.href) {
      return null;
    }
    return rebased.href;
  } catch {
    return null;
  }
}
