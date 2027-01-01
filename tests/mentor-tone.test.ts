import { test } from "node:test";
import assert from "node:assert/strict";
import { MENTOR_TONES, TONE_LABEL, TONE_PROMPT, isMentorTone } from "../src/lib/mentor-tone";

test("only casual and formal are tones", () => {
  assert.equal(isMentorTone("casual"), true);
  assert.equal(isMentorTone("formal"), true);
  for (const bad of ["Casual", "friendly", "", null, undefined, 1]) {
    assert.equal(isMentorTone(bad), false, String(bad));
  }
});

test("every tone has a wizard label and prompt wording", () => {
  for (const tone of MENTOR_TONES) {
    assert.ok(TONE_LABEL[tone]);
    assert.ok(TONE_PROMPT[tone]);
  }
});

test("the casual tone keeps the prompt wording used before tones were saved", () => {
  assert.equal(TONE_PROMPT.casual, "warm, encouraging");
});
