// Fails if the git tag (e.g. v1.2.3) doesn't match manifest.json's version.
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../src/manifest.json", import.meta.url)));
const ref = process.env.GITHUB_REF_NAME ?? process.argv[2];
if (!ref) {
  console.log(`manifest version: ${manifest.version}`);
  process.exit(0);
}
const tagVersion = ref.replace(/^v/, "");
if (tagVersion !== manifest.version) {
  console.error(`Tag ${ref} does not match manifest version ${manifest.version}`);
  process.exit(1);
}
console.log(`Tag ${ref} matches manifest version ${manifest.version}`);
