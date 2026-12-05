// Builds the Chrome package from src/: copies it to dist/chrome/, rewrites manifest.json
// for Chrome, and zips the result to dist/unwall_this_page-<version>-chrome.zip.
// src/manifest.json stays the single source of truth (version, permissions, commands).
// No dependencies: needs Node 22.2+ for zlib.crc32.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const dist = join(root, "dist");
const out = join(dist, "chrome");

export function toChromeManifest(m) {
  const c = structuredClone(m);
  delete c.browser_specific_settings;
  // Chrome MV3 runs the background as a service worker; Firefox uses an event page.
  c.background = { service_worker: c.background.scripts[0] };
  // Chrome doesn't accept SVG icons.
  c.icons = { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" };
  c.action = { ...c.action, default_icon: { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png" } };
  // Promise-returning chrome.contextMenus needs 123+.
  c.minimum_chrome_version = "123";
  return c;
}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

// Minimal zip writer (deflate, forward-slash entry names).
function zip(dir, file) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const path of listFiles(dir).sort()) {
    const name = Buffer.from(relative(dir, path).split(sep).join("/"));
    const data = readFileSync(path);
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0, 10); // time
    local.writeUInt16LE(0x21, 12); // date: 1980-01-01, keeps builds reproducible
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30); // version needed .. name length
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, packed);
    centrals.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(file, Buffer.concat([...locals, cd, end]));
}

const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: (p) => !p.endsWith(".svg") });
writeFileSync(join(out, "manifest.json"), JSON.stringify(toChromeManifest(manifest), null, 2) + "\n");
const zipPath = join(dist, `unwall_this_page-${manifest.version}-chrome.zip`);
zip(out, zipPath);
console.log(`Built ${relative(root, zipPath)} (unpacked: ${relative(root, out)})`);
