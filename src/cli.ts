#!/usr/bin/env node
import path from 'path';
import fs from 'fs';
import { Command } from 'commander';
import ora from 'ora';
import chalk from 'chalk';
import logSymbols from 'log-symbols';

import { fetchSourceMaps } from './core/fetch';
import { extractSourcesFromMaps } from './core/extract';

const MAX_FAILURES_SHOWN = 10;

const cli = new Command();

cli
  .name('smx')
  .description('Download sourcemaps and extract original sources')
  .argument('[assetsDirectory]', 'Directory containing JS assets', 'assets')
  .option('-m, --maps <dir>', 'Directory to store downloaded maps', 'maps')
  .option('-o, --out <dir>', 'Directory to extract sources to', 'extracted')
  .option(
    '-c, --concurrency <number>',
    'Parallel downloads',
    (v) => parseInt(v, 10),
    8,
  )
  .option(
    '-b, --base-url <url>',
    'Origin to try first when a baked-in sourceMappingURL fails ' +
      '(other origins seen in the assets are tried after it)',
  )
  .option('--only-fetch', 'Only download maps')
  .option('--only-extract', 'Only extract existing maps')
  .option('--clean', 'Clean maps/output before running')
  .option('-v, --verbose', 'Show detailed logs');

cli.parse(process.argv);

const options = cli.opts();

const assetsDirectory = path.resolve(cli.args[0] || 'assets');
const mapsDirectory = path.resolve(options.maps);
const outputDirectory = path.resolve(options.out);

function cleanDirectory(directoryPath: string) {
  if (fs.existsSync(directoryPath)) {
    fs.rmSync(directoryPath, { recursive: true, force: true });
  }
}

async function run() {
  console.log(chalk.bold.cyan('\nSourceMap Extractor\n'));

  if (options.clean) {
    const spinner = ora('Cleaning directories...').start();
    try {
      cleanDirectory(mapsDirectory);
      cleanDirectory(outputDirectory);
      spinner.succeed('Clean complete');
    } catch (error: any) {
      spinner.fail(String(error?.message || error));
      process.exit(1);
    }
  }

  if (!options.onlyExtract) {
    const spinner = ora('Downloading sourcemaps...').start();
    const fetchResult = await fetchSourceMaps({
      assetsDirectory,
      mapsDirectory,
      concurrency: options.concurrency,
      fallbackBaseUrl: options.baseUrl,
    });
    spinner.succeed(
      `Downloaded ${fetchResult.mapsDownloaded}, Failed ${fetchResult.mapsFailed}`,
    );

    if (fetchResult.mapsRecovered) {
      console.log(
        `${logSymbols.info} ${chalk.cyan(
          `${fetchResult.mapsRecovered} maps recovered by retrying another origin`,
        )}`,
      );
    }

    // Always show why downloads failed. A bare count gives nothing to act on.
    if (fetchResult.failures.length) {
      const shown = options.verbose
        ? fetchResult.failures
        : fetchResult.failures.slice(0, MAX_FAILURES_SHOWN);

      shown.forEach((failure) => {
        console.log(
          `${logSymbols.error} ${chalk.red(failure.fileName)} → ${failure.errorMessage} ${chalk.dim(failure.url)}`,
        );
        failure.fallbackAttempts.forEach((attempt) => {
          console.log(
            `  ${chalk.dim(`retry → ${attempt.errorMessage} ${attempt.url}`)}`,
          );
        });
      });

      const hidden = fetchResult.failures.length - shown.length;
      if (hidden > 0) {
        console.log(
          chalk.dim(`  ...and ${hidden} more (run with --verbose to see all)`),
        );
      }
    }
  }

  if (!options.onlyFetch) {
    const spinner = ora('Extracting sources...').start();
    const extractResult = extractSourcesFromMaps({
      mapsDirectory,
      outputDirectory,
    });

    spinner.succeed(
      `Processed ${extractResult.mapsProcessed}/${extractResult.totalMapFiles}, wrote ${extractResult.filesWritten} files`,
    );

    if (extractResult.mapsWithoutSourcesContent) {
      console.log(
        `${logSymbols.warning} ${chalk.yellow(
          `${extractResult.mapsWithoutSourcesContent} maps without sourcesContent`,
        )}`,
      );
    }
  }

  console.log('\n' + logSymbols.success, chalk.green('Done\n'));
}

run().catch((error) => {
  console.error(logSymbols.error, chalk.red(String(error)));
  process.exit(1);
});
