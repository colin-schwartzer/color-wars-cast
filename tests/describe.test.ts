// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";

const words = (text: string) => text.trim().split(/\s+/).length;

/** Every update a viewer would get, in order, over the whole sample game. */
function broadcast() {
  const game = sampleGameData();
  const last = game.turns.length - 1;
  const texts: { text: string; kind: string; turn: number }[] = [];
  texts.push({
    text: describeUpdate(pregameUpdate(game), stateAt(game, 0)),
    kind: "pregame",
    turn: 0,
  });
  let from = 0;
  let line = 2;
  for (const to of [
    0,
    60,
    120,
    240,
    360,
    480,
    600,
    720,
    840,
    960,
    1080,
    last,
  ]) {
    const update = summarizeSince(game, from, to, line++);
    texts.push({
      text: describeUpdate(update, stateAt(game, to)),
      kind: update.kind,
      turn: to,
    });
    from = to;
  }
  texts.push({
    text: describeUpdate(postgameUpdate(game, line), stateAt(game, last)),
    kind: "postgame",
    turn: last,
  });
  return { game, texts };
}

describe("describeUpdate", () => {
  it("starts with the energy tag, names both players and stays short", () => {
    const { game, texts } = broadcast();
    for (const { text } of texts) {
      expect(text).toMatch(/^\[(CALM|EXCITED|HUGE MOMENT)[^\]]*\] /);
      expect(text).toContain(game.red);
      expect(text).toContain(game.blue);
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
    }
  });

  it("uses the tag that matches the update's energy", () => {
    const game = sampleGameData();
    const update = summarizeSince(game, 0, 120, 3);
    expect(describeUpdate(update, stateAt(game, 120))).toMatch(
      new RegExp(`^${ENERGY_TAGS[update.energy].replace(/[[\]]/g, "\\$&")}`),
    );
  });

  it("gives the records before the game", () => {
    const game = sampleGameData();
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    const stakes = game.stakes;
    if (stakes?.red) {
      expect(text).toContain(`${stakes.red.w}-${stakes.red.d}-${stakes.red.l}`);
    }
    if (stakes?.blue) {
      expect(text).toContain(
        `${stakes.blue.w}-${stakes.blue.d}-${stakes.blue.l}`,
      );
    }
  });

  it("gives the score only when showScore is true", () => {
    const game = sampleGameData();
    for (const to of [120, 240, 360, 480, 600]) {
      const update = summarizeSince(game, to - 120, to, 4);
      const state = stateAt(game, to);
      const text = describeUpdate(update, state);
      if (update.showScore) {
        expect(text).toContain(String(state.score.red));
        expect(text).toContain(String(state.score.blue));
      }
    }
    const quiet = summarizeSince(game, 600, 900, 4);
    expect({ ...quiet, showScore: false }.showScore).toBe(false);
    expect(
      describeUpdate({ ...quiet, showScore: false }, stateAt(game, 900)),
    ).not.toMatch(/Score now|It stands|on the board/);
  });

  it("gives the swing's number", () => {
    const game = sampleGameData();
    const update = summarizeSince(game, 30, 90, 3);
    expect(update.kind).toBe("play");
    expect(update.swing).not.toBeNull();
    expect(describeUpdate(update, stateAt(game, 90))).toContain(
      String(update.swing!.amount),
    );
  });

  it("does not say who wins before the final", () => {
    const { texts } = broadcast();
    for (const { text, kind } of texts) {
      if (kind === "final" || kind === "postgame") continue;
      expect(text).not.toMatch(/\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i);
    }
  });

  it("names the winner and says the game is over in the final and wrap-up", () => {
    const { game, texts } = broadcast();
    const winner = game.result.winner;
    const finalText = texts.find((t) => t.kind === "final")!.text;
    const wrapUp = texts.find((t) => t.kind === "postgame")!.text;
    expect(finalText).toMatch(/over/i);
    if (winner === "red" || winner === "blue") {
      expect(finalText).toContain(game[winner]);
      expect(wrapUp).toContain(game[winner]);
    }
  });

  it("starts two lines in a row differently when nothing changed", () => {
    const game = sampleGameData();
    const state = stateAt(game, 900);
    const opening = (text: string) =>
      text
        .replace(/^\[[^\]]*\]\s*/, "")
        .split(/\s+/)
        .slice(0, 3)
        .join(" ");
    for (let line = 2; line < 14; line++) {
      const a = describeUpdate(summarizeSince(game, 600, 900, line), state);
      const b = describeUpdate(summarizeSince(game, 600, 900, line + 1), state);
      expect(opening(a)).not.toBe(opening(b));
    }
  });

  it("tells a story from the running stats when nothing is new", () => {
    const game = sampleGameData();
    const update = summarizeSince(game, 900, 900, 5);
    const text = describeUpdate(update, stateAt(game, 900));
    expect(words(text)).toBeGreaterThan(8);
  });
});
