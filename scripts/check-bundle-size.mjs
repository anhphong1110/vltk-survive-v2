import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { gzipSync } from "node:zlib";

const DIST = "dist";
const LIMIT_BYTES = 500 * 1024;

const html = readFileSync(join(DIST, "index.html"), "utf8");

const initialAssets = new Set(
  (html.match(/<(?:script|link)\b[^>]*>/g) ?? [])
    .filter(
      (tag) =>
        tag.startsWith("<script") ||
        /\brel="(?:stylesheet|modulepreload)"/.test(tag),
    )
    .map((tag) => tag.match(/\b(?:src|href)="([^"]+\.(?:js|css))"/)?.[1])
    .filter(Boolean),
);

if (initialAssets.size === 0) {
  process.stderr.write("No initial JS/CSS found in dist/index.html\n");
  process.exit(1);
}

let totalBytes = 0;
for (const asset of initialAssets) {
  totalBytes += gzipSync(readFileSync(join(DIST, asset))).length;
}

const summary = `Initial JS+CSS: ${totalBytes} bytes gzip (limit < ${LIMIT_BYTES})\n`;

if (totalBytes >= LIMIT_BYTES) {
  process.stderr.write(summary);
  process.exit(1);
}

process.stdout.write(summary);
