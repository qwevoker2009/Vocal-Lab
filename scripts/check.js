const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const errors = [];

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function checkJavaScript(source, label) {
  try {
    new vm.Script(source, { filename: label });
    console.log("✓ JavaScript:", path.relative(root, label));
  } catch (error) {
    errors.push(path.relative(root, label) + ": " + error.message);
  }
}

for (const htmlFile of ["index.html", "boyband-ai.html"]) {
  const full = path.join(root, htmlFile);
  if (!fs.existsSync(full)) {
    errors.push("Не найден файл страницы: " + htmlFile);
    continue;
  }
  const html = fs.readFileSync(full, "utf8");
  const ids = [...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(match => match[1]);
  const seen = new Set();
  const duplicates = new Set();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  if (duplicates.size) errors.push(htmlFile + ": повторяющиеся id: " + [...duplicates].join(", "));
  else console.log("✓ HTML id:", htmlFile);

  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]))
    .map(match => match[2])
    .filter(source => source.trim());
  scripts.forEach((source, index) => checkJavaScript(source, htmlFile + " inline #" + (index + 1)));
}

for (const directory of ["api", "lib"]) {
  for (const file of walk(path.join(root, directory)).filter(file => file.endsWith(".js"))) {
    checkJavaScript(fs.readFileSync(file, "utf8"), file);
  }
}

if (errors.length) {
  console.error("\nПроверки не пройдены:");
  for (const error of errors) console.error("✗", error);
  process.exitCode = 1;
} else {
  console.log("\nВсе базовые проверки пройдены.");
}
