import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { playFile } from "../play/make.mjs";

const here = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
test("the file to open starts the script that stands below it", () => {
  const file = playFile(), script = file.slice(file.lastIndexOf("#!PLAY") + 6);
  assert.equal(script.replaceAll("\r\n", "\n").trim(), readFileSync(here("play/play.ps1"), "utf8").trim());
  assert.ok(file.startsWith("@echo off\r\n") && !/[^\r]\n/.test(file));
  assert.ok(file.indexOf("exit /b\r\n") < file.lastIndexOf("#!PLAY"));
});
test("it plays on the base that we build on, and never lists the world or opens it to others", () => {
  const script = readFileSync(here("play/play.ps1"), "utf8");
  assert.ok(readFileSync(here("README.md"), "utf8").includes(script.match(/\$Base = '([0-9a-f]{40})'/)[1].slice(0, 7)));
  assert.doesNotMatch(script, /WEBRTC|0\.0\.0\.0/);
});
test("the real website has no download", () => {
  for (const name of readdirSync(here("website/page")).filter((one) => /\.(js|html|json)$/.test(one))) assert.doesNotMatch(readFileSync(here(`website/page/${name}`), "utf8"), /data-play|DominionPS\.(bat|zip)|\/play\//, name);
});
