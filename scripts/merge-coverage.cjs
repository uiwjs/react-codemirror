#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const libCoverage = require('istanbul-lib-coverage');
const libReport = require('istanbul-lib-report');
const reports = require('istanbul-reports');

const rootDir = path.resolve(__dirname, '..');
const outputDir = path.join(rootDir, 'coverage');
const searchRoots = ['core', 'merge', 'extensions', 'themes'];

function collectCoverageFiles(dir, files = []) {
  if (!fs.existsSync(dir)) {
    return files;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'coverage') {
      if (entry.name === 'coverage') {
        const coverageFile = path.join(dir, entry.name, 'coverage-final.json');
        if (fs.existsSync(coverageFile)) {
          files.push(coverageFile);
        }
      }
      continue;
    }

    if (entry.isDirectory()) {
      collectCoverageFiles(path.join(dir, entry.name), files);
    }
  }

  return files;
}

function toRepoRelativePath(filePath) {
  return path.relative(rootDir, filePath).split(path.sep).join('/');
}

const coverageFiles = searchRoots.flatMap((dir) => collectCoverageFiles(path.join(rootDir, dir)));

if (!coverageFiles.length) {
  console.error('No package coverage-final.json files found. Run package coverage first.');
  process.exit(1);
}

const coverageMap = libCoverage.createCoverageMap({});

for (const coverageFile of coverageFiles) {
  const rawMap = JSON.parse(fs.readFileSync(coverageFile, 'utf8'));
  const packageMap = libCoverage.createCoverageMap(rawMap);

  for (const filePath of packageMap.files()) {
    const fileCoverage = packageMap.fileCoverageFor(filePath).toJSON();
    fileCoverage.path = toRepoRelativePath(filePath);
    coverageMap.addFileCoverage(fileCoverage);
  }
}

fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });

const summaryContext = libReport.createContext({
  dir: outputDir,
  coverageMap,
  defaultSummarizer: 'nested',
});

reports.create('json-summary').execute(summaryContext);
reports.create('lcovonly').execute(summaryContext);
reports.create('text').execute(summaryContext);
reports.create('html').execute(
  libReport.createContext({
    dir: path.join(outputDir, 'lcov-report'),
    coverageMap,
    defaultSummarizer: 'nested',
  }),
);

console.log(`Merged ${coverageFiles.length} package coverage reports into ${path.relative(rootDir, outputDir)}/`);
