import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const files = ["src/messages/en.json", "src/messages/fa.json"];
const [en, fa] = files.map((f) => JSON.parse(readFileSync(join(ROOT, f), "utf8")));

function keys(value, prefix = "") {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

const enKeys = new Set(keys(en));
const faKeys = new Set(keys(fa));
const problems = [];

for (const key of enKeys) if (!faKeys.has(key)) problems.push(`fa missing: ${key}`);
for (const key of faKeys) if (!enKeys.has(key)) problems.push(`en missing: ${key}`);

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === "generated" || entry === "node_modules") return [];
      return sourceFiles(path);
    }
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

const translationCall = /(?:useTranslations|getTranslations)\(\s*"([^"]+)"/g;
let calls = 0;

for (const path of sourceFiles(join(ROOT, "src"))) {
  const text = readFileSync(path, "utf8");
  const rel = path.slice(ROOT.length + 1).replaceAll("\\", "/");
  const nsOf = new Map();

  for (const m of text.matchAll(
    /(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*"([^"]+)"/g,
  )) {
    nsOf.set(m[1], m[2]);
  }

  // const [locale, t, tCommon] = await Promise.all([getLocale(), getTranslations("ns"), …])
  // Namespace holders are right-aligned with the destructured names.
  for (const m of text.matchAll(
    /(?:const|let|var)\s+\[([^\]]+)\]\s*=\s*(?:await\s+)?Promise\.all\(\[([\s\S]*?)\]\)/g,
  )) {
    const names = m[1]
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean);
    const namespaces = [...m[2].matchAll(translationCall)].map((x) => x[1]);
    names.slice(-namespaces.length).forEach((name, i) => {
      nsOf.set(name, namespaces[i]);
    });
  }

  for (const m of text.matchAll(/\b(\w+)(?:\.(?:rich|raw|markup))?\(\s*"([^"]+)"/g)) {
    const ns = nsOf.get(m[1]);
    if (!ns) continue;
    calls++;
    if (!enKeys.has(`${ns}.${m[2]}`)) {
      const line = text.slice(0, m.index).split("\n").length;
      problems.push(`${rel}:${line} ${m[1]}("${m[2]}") -> no "${m[2]}" in "${ns}"`);
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem(s) across ${calls} calls`);
  process.exit(1);
}
console.log(`ok — ${calls} calls resolved, en/fa parity ${enKeys.size} keys`);
