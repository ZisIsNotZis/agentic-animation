import assert from "node:assert/strict";
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import type {YamlAudioPreparationArtifact} from "@anim/core";
import {assembleYamlAudio} from "../src/commands/yamlAudio";

// A short valid PCM take, made locally without TTS or checked-in fixtures.
function silentWav(): Buffer {
  const wav = Buffer.alloc(44 + 882);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(44100, 24);
  wav.writeUInt32LE(88200, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(882, 40);
  return wav;
}

for (const absolute of [false, true]) {
  test(`assembleYamlAudio reads a native ${absolute ? "absolute" : "relative"} take path`, async () => {
    const root = mkdtempSync(join(tmpdir(), "anim-audio-path-"));
    try {
      const episodeDir = join(root, "episode");
      mkdirSync(join(episodeDir, "audio"), {recursive: true});
      const audioPath = absolute ? join(root, "take.wav") : join("audio", "take.wav");
      writeFileSync(absolute ? audioPath : join(episodeDir, audioPath), silentWav());
      const preparation = {takes: [{audioPath, timing: {startSec: 0}}]} as YamlAudioPreparationArtifact;
      const output = await assembleYamlAudio(episodeDir, preparation, 0.01);
      assert.equal(output, join("audio", "yaml-mix.wav"));
      assert.ok(existsSync(join(episodeDir, output)));
    } finally {
      rmSync(root, {recursive: true, force: true});
    }
  });
}

test("assembleYamlAudio still rejects missing take files", async () => {
  const root = mkdtempSync(join(tmpdir(), "anim-audio-missing-"));
  try {
    const preparation = {takes: [{audioPath: join(root, "missing.wav"), timing: {startSec: 0}}]} as YamlAudioPreparationArtifact;
    await assert.rejects(assembleYamlAudio(root, preparation, 0.01), /yaml audio: missing take audio/);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});
