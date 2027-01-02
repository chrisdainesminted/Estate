/** Makes DominionPS.bat, the one file to open on a Windows PC: a few lines that start the script standing below them (play.ps1). */
import { readFileSync } from "node:fs";

const TOP = ["@echo off", "title DominionPS", "set \"DOMINION_FILE=%~f0\"",
  "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$t=[IO.File]::ReadAllText($env:DOMINION_FILE); & ([scriptblock]::Create($t.Substring($t.LastIndexOf('#!PLAY')+6)))\"",
  "exit /b", "#!PLAY"];
/** `friend`: only the launcher, which asks for a key. */
export function playFile({ friend = false } = {}) {
  const script = readFileSync(new URL("play.ps1", import.meta.url), "utf8").replace("$Join = $false", `$Join = $${friend}`);
  if (/[^\x00-\x7f]/.test(script) || script.includes("#!PLAY")) throw new Error("play.ps1 has to be plain letters only, without the mark between the two halves.");
  return [...TOP, ...script.trimEnd().split("\n"), ""].join("\r\n");
}
