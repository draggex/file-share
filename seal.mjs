// file share - run this after changing index.html: node seal.mjs
// writes the hashes of the script and the styles into the page's content security policy, so the
// browser runs exactly that and nothing else, and the hash of the whole page into SHA256SUMS
// (c) 2026 draggex. MIT license, see LICENSE.
//
// node seal.mjs --check   only looks, fails when something doesn't match

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const sha256 = (data, as) => createHash("sha256").update(data).digest(as);

export function seal(html) {
  const inside = (tag) => {
    const parts = html.split(new RegExp(`<${tag}>|</${tag}>`));
    if (parts.length !== 3) throw new Error(`expected exactly one <${tag}>`);
    return `'sha256-${sha256(parts[1], "base64")}'`;
  };
  const list = html.match(/const BROKERS = \[([^\]]*)\]/)[1];
  const hosts = [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const relay = html.match(/const RELAY = "([^"]*)"/)[1];
  if (relay) hosts.push(new URL(relay).origin);
  return html
    .replace(/script-src [^;]*;/, `script-src ${inside("script")};`)
    .replace(/style-src [^;]*;/, `style-src ${inside("style")};`)
    .replace(/connect-src [^;]*;/, `connect-src ${hosts.join(" ")};`);
}

if (process.argv[1] === import.meta.filename) {
  const page = new URL("index.html", import.meta.url);
  const sums = new URL("SHA256SUMS", import.meta.url);
  const html = readFileSync(page, "utf8");
  const sealed = seal(html);
  const line = `${sha256(sealed, "hex")}  index.html\n`;
  if (process.argv.includes("--check")) {
    if (sealed !== html || readFileSync(sums, "utf8") !== line) {
      console.error("index.html changed, run node seal.mjs");
      process.exit(1);
    }
    console.log("ok");
  } else {
    writeFileSync(page, sealed);
    writeFileSync(sums, line);
    console.log(line.trim());
  }
}
