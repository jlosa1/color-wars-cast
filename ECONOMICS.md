# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: Langfuse project `color-wars-cast`, session (broadcast) id `d0fd2bd6-1488-4ab3-b728-301d1fad4cde`.
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Orus`. Persona: `Dev`.

| Number                                   | Value   | Where I found it                                           |
| ---------------------------------------- | ------- | ---------------------------------------------------------- |
| Lines in the broadcast                   | 22      | Langfuse: generations in the trace                         |
| Cost per line (average)                  | $0.0092 | Langfuse: trace cost / lines ($0.2012 / 22)                |
| Cost per game (one 2-minute broadcast)   | $0.2012 | Langfuse: the trace's total cost                           |
| Latency (update to first audio, average) | 942 ms  | Langfuse: the generations' latency                         |
| Audio seconds per game                   | 138.2 s | Langfuse metadata `audioSeconds`                           |
| Cost per viewer-hour                     | $5.03   | Cost per game x (60 / game minutes) = $0.2012 x (60 / 2.4) |

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Audio in costs the most: $0.125 of $0.201, about 62%. The model hears its own past lines again on every line, so the audio it hears grows through the game. Audio out is next at 21%, then text in at 11% and thinking at 5%.

## 2. Two voices or two personas

I compared: two voices, Orus and Fenrir, with the same persona (Dev), on the same game (`r01-s01`, Bot 4 vs Bot 1).
Langfuse sessions: Orus `d0fd2bd6-1488-4ab3-b728-301d1fad4cde`, Fenrir `29800b99-40e2-45d6-bfb4-22584be9bafd`.

|                               | Option A: Orus       | Option B: Fenrir                                                                                   |
| ----------------------------- | -------------------- | -------------------------------------------------------------------------------------------------- |
| Lines in the broadcast        | 22                   | 18                                                                                                 |
| Cost per game                 | $0.2012              | $0.1705                                                                                            |
| Cost per line                 | $0.0092              | $0.0095                                                                                            |
| Audio seconds per game        | 138.2                | 139.2                                                                                              |
| Latency (average)             | 942 ms               | 983 ms                                                                                             |
| Which sounded better, and why | Orus sounded better. | Fenrir didn't sound exciting or appealing enough for me to consider using it for all of the games. |

Which is cheaper? Which is better? Is the better one worth its cost?
Fenrir is cheaper per game, by $0.031 (15%). Per line it is not cheaper: a Fenrir line costs 3.5% more. Fenrir only wins because its lines were longer, so it said 18 lines and not 22, and every extra line makes the model hear the whole past again. I think Orus sounded better. Yes, it is worth about $0.03 more per game, or about $0.80 more per viewer-hour.

## 3. My price

Model (pick one): per viewer. I present it as pay per game: a viewer buys a bundle of 10 games and each game costs one credit.

|                                       | Value                               |
| ------------------------------------- | ----------------------------------- |
| Price                                 | $5.00 per 10 games ($0.50 per game) |
| Cost to serve that unit               | $2.012 (10 games x $0.2012)         |
| Gross margin = (price - cost) / price | 59.8%                               |

How I worked out the cost of one unit:
One viewer watches one game, a broadcast of about 2.4 minutes with the Orus voice. Langfuse shows $0.2012 for that broadcast. A bundle is 10 games, so 10 x $0.2012 = $2.012. Gross margin = ($5.00 - $2.012) / $5.00 = 59.8%.

Why a customer would pay this price:
I believe it is the most value per game.

What the viewer sees on the pricing page:
Audiences pay for games they want to watch.

## 4. One residual risk

Using the card fee could reduce profit margins.

The numbers: a typical card fee is 2.9% + $0.30 per sale (check my processor's real rate). On a single $0.50 game that is about $0.31, which is more than the $0.30 left after the AI cost of $0.2012. On a $5.00 bundle the fee is about $0.445, so I keep about $2.54 (50.9%) after the AI cost and the fee.

What I would do about it: sell the bundle of 10 games for $5.00, so one fee covers 10 games and not one. If the fee or the AI cost still grows, I would raise the bundle price.
