#!/usr/bin/env node
/**
 * Generates docs/API.md and docs/openapi.json from the endpoint catalogue in
 * lib/api-docs/ (the single source of truth that also powers /docs).
 *
 *   npm run docs:generate
 *   BASE_URL=https://auth.example.com npm run docs:generate
 *
 * The catalogue only uses relative imports, so each file is transpiled with the
 * project's own TypeScript and loaded in-memory. No build step is needed.
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogueDir = path.join(root, "lib", "api-docs");
const BASE_URL = (process.env.BASE_URL ?? "https://your-domain.example").replace(/\/$/, "");

const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const source = readFileSync(file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const module = { exports: {} };
  cache.set(file, module);
  const localRequire = (request) => {
    if (!request.startsWith(".")) return require(request);
    const resolved = path.resolve(path.dirname(file), request);
    for (const candidate of [`${resolved}.ts`, path.join(resolved, "index.ts")]) {
      try {
        readFileSync(candidate);
        return load(candidate);
      } catch {
        /* try next */
      }
    }
    throw new Error(`Cannot resolve ${request} from ${file}`);
  };
  vm.runInNewContext(`(function(exports, require, module){${outputText}\n})`, {})(
    module.exports,
    localRequire,
    module,
  );
  return module.exports;
}

const catalogue = load(path.join(catalogueDir, "index.ts"));
const { buildOpenApiDocument } = load(path.join(catalogueDir, "openapi.ts"));
const { substituteBaseUrl } = load(path.join(catalogueDir, "base-url.ts"));
const { ALL_ENDPOINTS, GROUPS, ERROR_CODES } = catalogue;

const AUTH_LABEL = {
  none: "None (public)",
  bearer: "`Authorization: Bearer <sessionToken>`",
  cookie: "Dashboard session cookie (`fa_session`)",
  "cookie-or-user-key": "Dashboard session cookie **or** a user API key: `X-Api-Key: fak_...`",
  "admin-cookie": "Operator session cookie (`fa_admin_session`)",
  "portal-cookie": "End-user portal cookie (`fa_app_session`)",
  "api-key": "`X-Api-Key: fak_...`",
};

const fence = (sample) =>
  sample ? `\n\`\`\`${sample.lang}\n${substituteBaseUrl(sample.code, BASE_URL)}\n\`\`\`\n` : "";

const lines = [];
lines.push("# FastAuth API Reference", "");
lines.push(
  "> Generated from `lib/api-docs/` by `npm run docs:generate`. Do not edit by hand —",
  "> change the catalogue and regenerate. The live version is served at `/docs`, and the",
  "> machine-readable OpenAPI 3.1 spec at `/docs/openapi.json`.",
  "",
);
lines.push("## Conventions", "");
lines.push(
  `- **Base URL:** \`${BASE_URL}\` (replace with your deployment).`,
  "- **Format:** JSON request and response bodies, `Content-Type: application/json`.",
  "- **Envelope:** every response uses one shape.",
  "",
  "```jsonc",
  "// success",
  '{ "success": true, "data": { } }',
  "",
  "// failure",
  '{ "success": false, "error": "ACCOUNT_BANNED", "message": "This account has been banned." }',
  "```",
  "",
  "`error` is a stable machine-readable code — branch on it. `message` is for humans and may change.",
  "",
);

lines.push("## Choosing the right API", "", "| You are building… | Use | Authenticates with |", "| --- | --- | --- |");
const GROUP_AUTH = {
  v1: "End user: `X-App-Id` header, then `Authorization: Bearer <sessionToken>`",
  keys: AUTH_LABEL["api-key"],
  dashboard: AUTH_LABEL["cookie-or-user-key"],
  portal: AUTH_LABEL["portal-cookie"],
  admin: AUTH_LABEL["admin-cookie"],
};
for (const g of GROUPS) {
  lines.push(`| ${g.blurb.replace(/\|/g, "\\|")} | **${g.label}** | ${GROUP_AUTH[g.id]} |`);
}
lines.push("", "## Contents", "");
for (const g of GROUPS) lines.push(`- [${g.label}](#${g.anchor})`);
lines.push("- [Error codes](#error-codes)", "");

for (const g of GROUPS) {
  lines.push(`## ${g.label}`, "", g.blurb, "");
  const eps = ALL_ENDPOINTS.filter((e) => e.group === g.id);
  lines.push("| Method | Path | Summary |", "| --- | --- | --- |");
  for (const e of eps) lines.push(`| \`${e.method}\` | \`${e.path}\` | ${e.title} |`);
  lines.push("");
  for (const e of eps) {
    lines.push(`### ${e.title}`, "", `\`${e.method} ${e.path}\``, "", e.summary, "");
    lines.push(`**Auth:** ${AUTH_LABEL[e.auth]}`, "");
    if (e.params?.length) {
      lines.push("| Name | In | Type | Required | Description |", "| --- | --- | --- | --- | --- |");
      for (const p of e.params) {
        lines.push(
          `| \`${p.name}\` | ${p.in} | ${p.type} | ${p.required ? "yes" : "no"} | ${p.description.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`,
        );
      }
      lines.push("");
    }
    if (e.requestExample) lines.push("**Request**", fence(e.requestExample));
    if (e.responseExample) lines.push("**Response**", fence(e.responseExample));
    else if (e.successStatus) lines.push(`**Success status:** \`${e.successStatus}\``, "");
    if (e.errors?.length) {
      lines.push("**Errors**", "", "| Status | Code | When |", "| --- | --- | --- |");
      for (const err of e.errors) lines.push(`| ${err.status} | \`${err.code}\` | ${err.when.replace(/\|/g, "\\|")} |`);
      lines.push("");
    }
    if (e.notes?.length) {
      lines.push("**Notes**", "");
      for (const n of e.notes) lines.push(`- ${n}`);
      lines.push("");
    }
  }
}

lines.push("## Error codes", "", "| Code | HTTP | Meaning |", "| --- | --- | --- |");
for (const c of ERROR_CODES) lines.push(`| \`${c.code}\` | ${c.status} | ${c.meaning.replace(/\|/g, "\\|")} |`);
lines.push("");

mkdirSync(path.join(root, "docs"), { recursive: true });
writeFileSync(path.join(root, "docs", "API.md"), lines.join("\n"));
writeFileSync(
  path.join(root, "docs", "openapi.json"),
  JSON.stringify(buildOpenApiDocument(BASE_URL), null, 2) + "\n",
);
console.log(`Wrote docs/API.md (${ALL_ENDPOINTS.length} endpoints) and docs/openapi.json`);
