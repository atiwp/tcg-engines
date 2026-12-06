// OP Practice fork fix 12 (user-approved 2026-12-06), see FORK-CHANGES.md: per the official Q&A
// (qa_op05.pdf, OP05-001 Sabo) a Character whose power reaches 5000 through a Counter in the Counter
// Step may still be given -1000 power instead of being K.O.'d. The battle K.O. replacement lookup
// counts battle.counterTotal for the defending Character's power filters.
import { describe, expect, test } from "vite-plus/test";
import {
  eb01Doma005,
  op01Crocodile067,
  op05Bellamy035,
  op05Sabo001,
  pSanji034,
} from "@tcg/op-cards";

import { OnePieceTestEngine } from "../../src/index.ts";

type Card = typeof pSanji034 | typeof eb01Doma005 | typeof op05Bellamy035;

function setup(defender: Card, withCounter: boolean) {
  const engine = OnePieceTestEngine.create(
    { character: [{ card: op01Crocodile067, playedOnTurn: 0 }] },
    {
      leaderCardId: op05Sabo001,
      character: [{ card: defender, rested: true, playedOnTurn: 0 }],
      hand: withCounter ? [eb01Doma005] : [],
      activeDon: 1,
    },
    { firstPlayer: "north", activeSeat: "north" },
  );
  const targetId = engine.findCardInZone("north", "character", defender);
  engine.attachDon(engine.leader("north"), 1, "north");
  engine.endTurn("north");
  engine.declareAttack(
    engine.findCardInZone("south", "character", op01Crocodile067),
    targetId,
    "south",
  );
  if (withCounter) {
    const counterId = engine.findCardInZone("north", "hand", eb01Doma005);
    engine.resolveDecision("battleCounter", { selectedIds: [counterId] }, "north");
  }
  return { engine, targetId };
}

const offered = (engine: OnePieceTestEngine) =>
  engine
    .getState()
    .promptQueue.some(
      (p) => p.status === "pending" && p.resolutionContext?.intent === "battleKoReplacement",
    );
const power = (engine: OnePieceTestEngine, id: string) =>
  engine.getView("north").players.north.characters.find((c) => c?.instanceId === id)?.power;
const inTrash = (engine: OnePieceTestEngine, id: string) =>
  engine.getView("north").players.north.trash.some((c) => c.instanceId === id);

describe("battle K.O. replacement power filter counts Counter Step power (fork fix 12)", () => {
  test("4000 Character + 1000 Counter is offered the replacement and survives with -1000 when accepted", () => {
    const { engine, targetId } = setup(pSanji034, true);
    expect(offered(engine)).toBe(true);
    engine.resolveDecision("battleKoReplacement", { optionId: "yes" }, "north");
    expect(power(engine, targetId)).toBe(3000);
    expect(inTrash(engine, targetId)).toBe(false);
  });

  test("declining the replacement K.O.'s the Character", () => {
    const { engine, targetId } = setup(pSanji034, true);
    engine.resolveDecision("battleKoReplacement", { optionId: "no" }, "north");
    expect(inTrash(engine, targetId)).toBe(true);
  });

  test("without a Counter the 4000 Character is K.O.'d with no prompt", () => {
    const { engine, targetId } = setup(pSanji034, false);
    expect(offered(engine)).toBe(false);
    expect(inTrash(engine, targetId)).toBe(true);
  });

  test("3000 Character + 1000 Counter (4000) is not offered", () => {
    const { engine, targetId } = setup(eb01Doma005, true);
    expect(offered(engine)).toBe(false);
    expect(inTrash(engine, targetId)).toBe(true);
  });

  test("a 5000 Character is still offered", () => {
    const { engine, targetId } = setup(op05Bellamy035, false);
    expect(offered(engine)).toBe(true);
    engine.resolveDecision("battleKoReplacement", { optionId: "yes" }, "north");
    expect(power(engine, targetId)).toBe(4000);
  });
});
