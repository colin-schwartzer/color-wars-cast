// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Rules (specs/module-6/spec.md section 1): start with the energy tag, at most
// 60 words, name both players, give the score only when update.showScore is
// true, vary the wording, and never say who wins before the final.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** Pick one option, rotating with the line number so lines do not repeat. */
const rotate = <T>(options: readonly T[], line: number): T =>
  options[Math.abs(line) % options.length];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const other = (side: Side): Side => (side === "red" ? "blue" : "red");

/** "Seed 3 Bot 4 (7-0-2, 21 points)", or just the name when no record is known. */
function who(name: string, stake: Standing | null): string {
  return stake
    ? `Seed ${stake.rank} ${name} (${stake.w}-${stake.d}-${stake.l}, ${plural(stake.points, "point")})`
    : name;
}

/** The pre-game show: who plays, their records and the stakes. */
function pregame(state: LiveState): string {
  const { red, blue, stakes } = state;
  const lines = [
    `${who(red, stakes.red)} takes red. ${who(blue, stakes.blue)} takes blue.`,
    `Red is ${who(red, stakes.red)}. Blue is ${who(blue, stakes.blue)}.`,
  ];
  const text = rotate(lines, state.turn);
  if (stakes.red && stakes.blue) {
    const higher = stakes.red.rank <= stakes.blue.rank ? red : blue;
    return `${text} Every point counts, and ${higher} holds the better rank.`;
  }
  return `${text} Every point counts.`;
}

/** The score, only when the update asks for it. Both numbers, now. */
function score(update: LiveUpdate, state: LiveState): string {
  if (!update.showScore) return "";
  const { red, blue } = state.score;
  const text = rotate(
    [
      `Score now: ${state.red} ${red}, ${state.blue} ${blue}.`,
      `It stands ${state.red} ${red}, ${state.blue} ${blue}.`,
      `${state.red} ${red}, ${state.blue} ${blue} on the board.`,
    ],
    update.line,
  );
  return text;
}

/** What changed since the last update, best first. */
function news(update: LiveUpdate, state: LiveState): string[] {
  const name = (side: Side) => state[side];
  const facts: string[] = [];
  const { comeback, swing, leadChanges } = update;

  if (comeback) {
    facts.push(
      `${name(comeback.side)} was ${plural(comeback.behind, "square")} behind and now leads, a real comeback!`,
    );
  }
  if (swing) {
    facts.push(
      `${name(swing.side)} moved the gap by ${plural(swing.amount, "square")} in a few turns.`,
    );
  }
  if (leadChanges.length > 0 && !comeback) {
    const now = leadChanges[leadChanges.length - 1].side;
    facts.push(
      leadChanges.length > 1
        ? `The lead changed hands ${leadChanges.length} times, and ${name(now)} has it now.`
        : `${name(now)} takes the lead from ${name(other(now))}.`,
    );
  }
  if (update.flipped > 0) {
    facts.push(
      `${plural(update.flipped, "square")} changed color, snatched from the other side.`,
    );
  }
  if (update.bombs > 0) {
    facts.push(
      `${update.bombs === 1 ? "A bomb goes" : `${update.bombs} bombs go`} off and paints the board.`,
    );
  }
  if (facts.length === 0) {
    const { red, blue } = update.gained;
    if (red !== 0 || blue !== 0) {
      facts.push(
        `${state.red} gained ${red}, ${state.blue} gained ${blue}, and the gap was ${Math.abs(update.gapThen)}.`,
      );
    }
  }
  return facts;
}

/** A story from the running stats, for a stretch with nothing new. */
function story(update: LiveUpdate, state: LiveState): string {
  const name = (side: Side) => state[side];
  const left = state.lastTurn - state.turn;
  const options: string[] = [];
  if (state.stalled) {
    options.push(
      `${name(state.stalled.side)} has not added a square in ${state.stalled.turns} turns.`,
    );
  }
  const { red, blue } = state.momentum;
  if (red !== blue) {
    const ahead: Side = red > blue ? "red" : "blue";
    options.push(
      `${name(ahead)} has the momentum, ${Math.max(red, blue)} squares to ${Math.min(red, blue)} lately.`,
    );
  }
  if (state.longestLead) {
    options.push(
      `${name(state.longestLead.side)} has led for as long as ${plural(state.longestLead.turns, "turn")} in one stretch.`,
    );
  }
  if (state.biggestSwing) {
    options.push(
      `The biggest swing so far was ${name(state.biggestSwing.side)}, moving the gap ${state.biggestSwing.amount}.`,
    );
  }
  if (state.leadChanges > 0) {
    options.push(
      `The lead has changed hands ${plural(state.leadChanges, "time")}.`,
    );
  }
  options.push(
    `${state.painted} percent of the open board is painted, ${plural(left, "turn")} to go.`,
  );
  return rotate(options, update.line);
}

/** The game is over: say who won (the only update besides the wrap-up). */
function final(state: LiveState): string {
  const result = state.result;
  const { red, blue } = state.score;
  const finish = `${state.red} ${red}, ${state.blue} ${blue}.`;
  if (result?.winner === "red" || result?.winner === "blue") {
    return `The game is over! ${state[result.winner]} wins it. ${finish}`;
  }
  return `The game is over, and it ends level. ${finish}`;
}

/** The wrap-up after the final: the result and one fact about how it went. */
function postgame(state: LiveState): string {
  const result = state.result;
  const winner = result?.winner;
  const head =
    winner === "red" || winner === "blue"
      ? `${state[winner]} won, ${state[other(winner)]} fell short. ${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`
      : `${state.red} and ${state.blue} finished level, ${state.score.red} to ${state.score.blue}.`;
  const fact =
    state.leadChanges > 0
      ? `The lead changed hands ${plural(state.leadChanges, "time")}.`
      : state.biggestSwing
        ? `The biggest swing moved the gap ${state.biggestSwing.amount}.`
        : "It stayed tight all game.";
  return `${head} ${fact}`;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 * Only the "final" and "postgame" updates say who won.
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];

  if (update.kind === "pregame") return `${tag} ${pregame(state)}`;
  if (update.kind === "final") return `${tag} ${final(state)}`;
  if (update.kind === "postgame") return `${tag} ${postgame(state)}`;

  const total = score(update, state);

  if (update.kind === "start") {
    const go = rotate(
      [
        `And we're live! ${state.red} against ${state.blue}.`,
        `The game is on, ${state.red} versus ${state.blue}!`,
      ],
      update.line,
    );
    return `${tag} ${go} ${total}`.trim();
  }

  const facts = news(update, state).slice(0, 2);
  const body = facts.length > 0 ? facts.join(" ") : story(update, state);
  const names = `${state.red} and ${state.blue}`;
  const mentionsBoth = body.includes(state.red) && body.includes(state.blue);
  const lead = rotate(
    [
      "Right now,",
      "Meanwhile,",
      "Here's the picture:",
      "Take a look:",
      "Watch this:",
      "Heads up,",
    ],
    update.line,
  );
  const text = mentionsBoth ? body : `${body} ${names} are still at it.`;
  return `${tag} ${lead} ${text} ${total}`.trim();
}
