/* Stamp a release: move the CHANGELOG Unreleased section to a dated one, bump package version.
   Usage: node tools/release.js 1.4.0
   After it runs: review the diff, commit, and tag (git tag vX.Y.Z && git push origin main --tags). */
const fs = require("fs");
const path = require("path");
const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) { console.error("Usage: node tools/release.js X.Y.Z"); process.exit(1); }

const root = path.join(__dirname, "..");
const changelogPath = path.join(root, "CHANGELOG.md");
let changelog = fs.readFileSync(changelogPath, "utf8");
const date = new Date().toISOString().slice(0, 10);
if (!changelog.includes("## [Unreleased]")) { console.error("No [Unreleased] section found in CHANGELOG.md"); process.exit(1); }
changelog = changelog.replace("## [Unreleased]", `## [${version}] — ${date}`);
if (!changelog.includes("[unreleased]:")) {
  const repo = "https://github.com/Blaize8802/ascend-bestiary-studio";
  changelog += `\n[unreleased]: ${repo}/compare/v${version}...HEAD\n[${version}]: ${repo}/releases/tag/v${version}\n`;
} else {
  changelog = changelog.replace(/\[unreleased\]:\s*(\S+)/, `[unreleased]: $1...v${version}\n[${version}]: $1...v${version}`.replace("$1...v", (m) => m));
}
fs.writeFileSync(changelogPath, changelog);

const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

console.log(`CHANGELOG [Unreleased] -> [${version}] — ${date}; package.json version -> ${version}`);
try {
  require("child_process").execSync(`git tag v${version}`, { cwd: root, stdio: "inherit" });
  console.log(`Created git tag v${version} — after committing: git push origin <branch> --tags`);
} catch (e) {
  console.log(`Could not create tag v${version} (already exists or not a git repo?) — tag manually after committing.`);
}
