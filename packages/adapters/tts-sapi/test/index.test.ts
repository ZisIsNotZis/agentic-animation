import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSapiVoice, sapiScript } from "../src/index";

// The reported voice is the only record of which SAPI voice produced a take, so
// it must be the real name and an empty report must never pass as success.

test("the PS1 reads the voice from $s.Voice.Name, not the always-empty nested VoiceInfo", () => {
  const script = sapiScript("你好", "Microsoft Huihui Desktop", "C:/tmp/out.wav");
  assert.match(script, /\$s\.Voice\.Name/);
  assert.doesNotMatch(script, /Voice\.VoiceInfo\.Name/);
});

test("the PS1 reads the voice before and after it speaks", () => {
  const script = sapiScript("hi", "Microsoft Zira Desktop", "C:/tmp/out.wav");
  assert.match(script, /'VOICE=' \+ \$s\.Voice\.Name/);
  assert.match(script, /'VOICE_AFTER=' \+ \$s\.Voice\.Name/);
  const speakAt = script.indexOf("$s.Speak(");
  assert.ok(script.indexOf("'VOICE='") < speakAt, "the first read precedes synthesis");
  assert.ok(script.indexOf("'VOICE_AFTER='") > speakAt, "the second read follows synthesis");
});

test("a reported voice is parsed out of stdout verbatim", () => {
  assert.equal(parseSapiVoice("VOICE=Microsoft Huihui Desktop\r\nVOICE_AFTER=Microsoft Huihui Desktop\r\n"), "Microsoft Huihui Desktop");
  assert.equal(parseSapiVoice("noise\r\nVOICE=Microsoft Zira Desktop\r\nVOICE_AFTER=Microsoft Zira Desktop"), "Microsoft Zira Desktop");
});

test("an unreported voice fails the take instead of being recorded as blank", () => {
  assert.throws(() => parseSapiVoice("VOICE=\r\nVOICE_AFTER=\r\n"), /voice was not reported/);
  assert.throws(() => parseSapiVoice("nothing here"), /voice was not reported/);
  assert.throws(() => parseSapiVoice("VOICE=Microsoft Huihui Desktop"), /not reported after synthesis/);
});

test("a voice that changes mid-synthesis fails instead of being half-attributed", () => {
  assert.throws(
    () => parseSapiVoice("VOICE=Microsoft Huihui Desktop\r\nVOICE_AFTER=Microsoft Zira Desktop"),
    /voice changed during synthesis/,
  );
});
