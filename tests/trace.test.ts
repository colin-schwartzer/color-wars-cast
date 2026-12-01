// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

// Fake Langfuse: records what traceLine() sends. No keys, no network.
const calls = {
  attributes: [] as Record<string, unknown>[],
  observations: [] as {
    name: string;
    body: Record<string, unknown>;
    options: Record<string, unknown>;
    endedAt: Date | null;
  }[],
};
vi.mock("@langfuse/tracing", () => ({
  propagateAttributes: (attrs: Record<string, unknown>, fn: () => unknown) => {
    calls.attributes.push(attrs);
    return fn();
  },
  startObservation: (
    name: string,
    body: Record<string, unknown>,
    options: Record<string, unknown>,
  ) => {
    const record = { name, body, options, endedAt: null as Date | null };
    calls.observations.push(record);
    return {
      end: (at: Date) => {
        record.endedAt = at;
      },
    };
  },
}));

let configured = true;
vi.mock("@/lib/ai/langfuse", () => ({
  isLangfuseConfigured: () => configured,
  traceParent: async (id: string) => ({ traceId: `trace-of-${id}` }),
}));

import { traceLine } from "@/lib/cast/trace";

const line = (overrides: Partial<TracedLine> = {}): TracedLine => ({
  broadcastId: "b-1",
  gameId: "g-7",
  line: 3,
  kind: "play",
  energy: "HUGE",
  update: "[HUGE MOMENT, go wild] Bot 1 swings 21.",
  transcript: "What a swing!",
  usage: {} as TracedLine["usage"],
  sentAt: "2026-12-01T10:00:00.000Z",
  firstAudioAt: "2026-12-01T10:00:01.000Z",
  endedAt: "2026-12-01T10:00:05.000Z",
  latencyMs: 1000,
  audioSeconds: 3.5,
  model: "gemini-3.8-live",
  voice: "Puck",
  persona: "Dash",
  tokens: { input: 100, output: 80, total: 180 } as TracedLine["tokens"],
  cost: { input: 0.001, output: 0.002, total: 0.003 } as TracedLine["cost"],
  ...overrides,
});

beforeEach(() => {
  calls.attributes.length = 0;
  calls.observations.length = 0;
  configured = true;
});

describe("traceLine", () => {
  it("sends one commentary-line generation with tokens, cost, times and metadata", async () => {
    await traceLine(line());
    expect(calls.observations).toHaveLength(1);
    const { name, body, options, endedAt } = calls.observations[0];
    expect(name).toBe("commentary-line");
    expect(options).toMatchObject({
      asType: "generation",
      startTime: new Date("2026-12-01T10:00:00.000Z"),
      parentSpanContext: { traceId: "trace-of-b-1" },
    });
    expect(endedAt).toEqual(new Date("2026-12-01T10:00:05.000Z"));
    expect(body).toMatchObject({
      model: "gemini-3.8-live",
      input: "[HUGE MOMENT, go wild] Bot 1 swings 21.",
      output: "What a swing!",
      completionStartTime: new Date("2026-12-01T10:00:01.000Z"),
      usageDetails: { input: 100, output: 80, total: 180 },
      costDetails: { input: 0.001, output: 0.002, total: 0.003 },
      metadata: {
        gameId: "g-7",
        line: 3,
        energy: "HUGE",
        persona: "Dash",
        voice: "Puck",
        latencyMs: 1000,
        audioSeconds: 3.5,
      },
    });
  });

  it("puts every line of a broadcast in one trace and one session", async () => {
    await traceLine(line({ line: 1 }));
    await traceLine(line({ line: 2 }));
    expect(calls.attributes).toEqual([
      { sessionId: "b-1", traceName: "broadcast" },
      { sessionId: "b-1", traceName: "broadcast" },
    ]);
    const traces = calls.observations.map(
      (o) => (o.options.parentSpanContext as { traceId: string }).traceId,
    );
    expect(new Set(traces).size).toBe(1);
  });

  it("leaves out completionStartTime when no audio came", async () => {
    await traceLine(line({ firstAudioAt: null, latencyMs: null }));
    expect(calls.observations[0].body).not.toHaveProperty(
      "completionStartTime",
    );
  });

  it("sends nothing without the Langfuse keys", async () => {
    configured = false;
    await traceLine(line());
    expect(calls.observations).toHaveLength(0);
    expect(calls.attributes).toHaveLength(0);
  });
});
