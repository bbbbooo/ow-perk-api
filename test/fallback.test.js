import test from "node:test";
import assert from "node:assert/strict";
import { getFallbackHeroPerks, getFallbackHeroes } from "../src/fallback.js";
import { resolveHero, resolveKnownHero } from "../src/heroes.js";
import { localizePerkData } from "../src/localization.js";

test("모드별 저장 통계를 불러온다", () => {
  assert.ok(getFallbackHeroes("all").length > 0);
  assert.ok(getFallbackHeroes("quickplay").length > 0);
  assert.ok(getFallbackHeroes("competitive").length > 0);
});

test("저장 통계에서 영웅별 특전을 찾고 폴백 상태를 표시한다", () => {
  const ana = getFallbackHeroPerks("ana", "all");
  assert.equal(ana.hero, "ana");
  assert.equal(ana._fallback, true);
  assert.ok(ana._snapshotAt);
  assert.ok(ana.perks.length > 0);
});

test("허드슨의 한영 이름으로 각 모드의 저장된 특전 4개를 조회한다", () => {
  for (const name of ["허드슨", "Hudson"]) {
    assert.equal(resolveKnownHero(name)?.hero, "hudson");
    for (const mode of ["all", "quickplay", "competitive"]) {
      assert.equal(resolveHero(name, getFallbackHeroes(mode))?.hero, "hudson");
    }
  }
  for (const mode of ["all", "quickplay", "competitive"]) {
    const { perks } = localizePerkData(getFallbackHeroPerks("hudson", mode));
    assert.deepEqual(perks.map(({ tier, name }) => [tier, name]), [
      ["minor", "폭풍 방호"], ["minor", "도청"], ["major", "정전기 충전"], ["major", "녹아웃"],
    ]);
    assert.ok(perks.every((perk) => perk.description && perk.description_en));
  }
});
