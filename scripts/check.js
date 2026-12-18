const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const errors = [];

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function checkJavaScript(source, label) {
  try {
    new vm.Script(source, { filename: label });
    console.log("✓ JavaScript syntax:", label);
  } catch (error) {
    errors.push(label + ": " + error.message);
  }
}

const html = read("index.html");
const ids = [...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((match) => match[1]);
const seen = new Set();
const duplicates = new Set();

for (const id of ids) {
  if (seen.has(id)) duplicates.add(id);
  seen.add(id);
}

if (duplicates.size) {
  errors.push("Duplicate HTML id values: " + [...duplicates].join(", "));
} else {
  console.log("✓ HTML ids: no duplicates");
}

const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter((match) => !/\bsrc\s*=/.test(match[1]))
  .map((match) => match[2])
  .filter((script) => script.trim());

if (!inlineScripts.length) {
  errors.push("No inline JavaScript found in index.html");
} else {
  inlineScripts.forEach((script, index) => {
    checkJavaScript(script, "index.html inline script #" + (index + 1));
  });
}

for (const file of ["api/audius.js", "api/preview.js", "api/search.js"]) {
  if (!fs.existsSync(path.join(root, file))) {
    errors.push("Missing expected API file: " + file);
    continue;
  }
  checkJavaScript(read(file), file);
}

if (errors.length) {
  console.error("\nChecks failed:");
  for (const error of errors) console.error("✗", error);
  process.exitCode = 1;
} else {
  console.log("\nAll basic checks passed.");
}
