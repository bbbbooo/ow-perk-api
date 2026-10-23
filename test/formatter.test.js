import test from "node:test";
import assert from "node:assert/strict";
import { percent, tierLines } from "../src/formatter.js";
import { localizePerkData } from "../src/localization.js";

test("선택률을 백분율 한 자리로 표시한다", () => assert.equal(percent(0.586), "58.6%"));

test("선호 특전을 먼저 표시하고 공식 한국어 이름을 사용한다", () => {
  const lines = tierLines([
    { slug: "local_anesthetic", name: "Local Anesthetic", tier: "minor", pick_rate: 0.4, picks: 4 },
    { slug: "speed_serum", name: "Speed Serum", tier: "minor", pick_rate: 0.6, picks: 6 },
  ], "minor", "ana");
  assert.match(lines, /^🏆 \*\*가속 혈청\*\*/);
  assert.match(lines, /나노 강화제가 아나와 대상 모두/);
});

test("API 데이터는 공식 한국어 이름과 원문 이름을 함께 제공한다", () => {
  const data = localizePerkData({
    hero: "ana",
    perks: [{ slug: "local_anesthetic", name: "Local Anesthetic" }],
  });
  assert.equal(data.perks[0].name, "국소 마취");
  assert.equal(data.perks[0].name_en, "Local Anesthetic");
  assert.match(data.perks[0].description, /수면총/);
  assert.match(data.perks[0].description_en, /Sleep dart/);
});

test("독트린과 디몬의 공식 한국어 특전을 제공한다", () => {
  const doctrine = localizePerkData({
    hero: "doctrine",
    perks: [{ slug: "cost_of_life", name: "Cost of Life" }],
  });
  const dmon = localizePerkData({
    hero: "dmon",
    perks: [{ slug: "beast_within", name: "Beast Within" }],
  });
  assert.equal(doctrine.perks[0].name, "생명의 대가");
  assert.match(doctrine.perks[0].description, /최대 생명력을 25 희생/);
  assert.equal(dmon.perks[0].name, "내면의 야수");
});
