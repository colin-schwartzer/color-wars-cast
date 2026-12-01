# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: I played the same game twice on my own machine with live keys. The numbers are the `[ai_calls]` lines the app logs for every commentator line. They use the same prices and cost the app sends to Langfuse (`lib/ai/pricing.ts`). Each run is one `broadcast` trace and session in my Langfuse project (the two sessions with 21 and 17 `commentary-line` generations).
Game: `r01-s05` (red Bot 4 vs blue Bot 2). Voice: Fenrir (run A) and Puck (run B). Persona: Edward.

| Number (run B, Puck, my pick)            | Value        | Where I found it                                                                                                  |
| ---------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| Lines in the broadcast                   | 17           | `[ai_calls]` lines of the run (Langfuse: generations in the trace)                                                |
| Cost per line (average)                  | $0.0101      | $0.17147 / 17 lines                                                                                               |
| Cost per game (one broadcast)            | $0.171       | Sum of the 17 lines' `cost_usd` (the trace's total cost)                                                          |
| Latency (update to first audio, average) | 991 ms       | Average `latency_ms` of the 17 lines                                                                              |
| Audio seconds per game                   | not read yet | Langfuse metadata `audioSeconds` (I did not copy it from Langfuse)                                                |
| Cost per viewer-hour                     | about $4.12  | $0.171 per game x (60 / 2.5 minutes). The broadcast took about 2.5 minutes, from the first token to the last line |

Which part costs the most: input. Run B used 61,159 tokens in and 3,579 out. The model hears its own past lines again on every turn, so each line costs more than the one before: the first line cost about $0.004 and the last about $0.014 in run A. I did not split the cost by text and audio.

## 2. Two voices or two personas

I compared: Fenrir and Puck, with the same persona (Edward), on the same game (`r01-s05`).

|                               | Option A: Fenrir                                                                                                                                    | Option B: Puck                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Cost per game                 | $0.181                                                                                                                                              | $0.171                                                                                           |
| Cost per line                 | $0.0086                                                                                                                                             | $0.0101                                                                                          |
| Lines per game                | 21                                                                                                                                                  | 17                                                                                               |
| Tokens in / out               | 70,835 / 3,279                                                                                                                                      | 61,159 / 3,579                                                                                   |
| Latency (average)             | 1,604 ms                                                                                                                                            | 991 ms                                                                                           |
| Which sounded better, and why | I read the captions and did not listen to both voices, so I cannot rate the sound. Fenrir's last line was plain: "absolutely dominated this match". | Puck's last line opened with "Awesome!", which fits Edward's persona. I have not listened to it. |

Which is cheaper? Puck, by about 5% per game ($0.171 vs $0.181), because it said fewer lines. Fenrir was cheaper per line. Which is better? Puck answered faster (991 ms vs 1,604 ms) and its caption matched the persona. Is it worth its cost? Yes. It costs no more and feels faster, so I pick Puck. One game per voice is a small sample, so the gap in cost per game may be noise.

## 3. My price

Model: per viewer, pay per game.

|                                       | Value          |
| ------------------------------------- | -------------- |
| Price                                 | $0.99 per game |
| Cost to serve that unit               | $0.171 (Puck)  |
| Gross margin = (price - cost) / price | 82.7%          |

How I worked out the cost of one unit: one game is one 2.5 minute broadcast, and it cost $0.171 in run B. A subscription is risky: at about $4 per viewer-hour, a viewer who watches 3 hours a month would cost me about $12.

Why a customer would pay this price: a live commentator makes a silent replay easy to follow, and 99 cents is less than a coffee. They pay only for games they watch.

Pricing-page sentences (draft, to review): "Every game, called live by Edward. Just $0.99 per game, no subscription."

## 4. One residual risk

The cost may be higher than my numbers. Input tokens grow with every line, so a longer game or a chattier persona costs more, and my cost per viewer-hour assumes a steady rate that this growth breaks. Google also prices "thinking" tokens in ways the pricing page does not fully split, so my estimate may be off. I would test longer games and cap the number of lines per game before launch.
