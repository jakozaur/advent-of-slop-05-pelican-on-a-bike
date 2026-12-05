# Pelican on a bike, release by release

Day 5 of [Advent of AI Slop](https://advent-of-slop.quesma.com), "Pelican on a bike".

Page: https://jakozaur.github.io/advent-of-slop-05-pelican-on-a-bike/

All pictures are [Simon Willison](https://simonwillison.net/)'s: he invented the
[pelican on a bicycle benchmark](https://simonwillison.net/2024/Oct/25/pelicans-on-a-bicycle/), ran it against each
model and published the results under
[pelican-riding-a-bicycle](https://simonwillison.net/tags/pelican-riding-a-bicycle/). This page only puts them in a
row.

Two years of language models answering "Generate an SVG of a pelican riding a bicycle", played as a film in the
order the models were released: 183 releases, 286 pictures. The chart under the picture is the timeline; each dot is
a release, placed by date and score.

By default the film shows 64 releases: those that set a record or came close to the best pelican of their day. A
release is kept if it scores at least a share of the best score so far, 100% at the first release easing linearly to
71% at the last. "Every pelican" shows all 183.

## Sources

- Pictures, model names, run settings and post links: Simon Willison's posts tagged
  [pelican-riding-a-bicycle](https://simonwillison.net/tags/pelican-riding-a-bicycle/) (163 posts read, October 2024 to
  November 2026; 128 of them supplied pictures). He ran the prompt and rendered each SVG. A few pictures in his posts are runs by other people
  (for example Andrej Karpathy's Grok 3 runs); the linked post says so. Every frame links to its post; the full
  list is in [`src/data.json`](src/data.json). The pictures are republished here with credit; no licence for
  reuse was checked.
- Release dates: the posts where they state them, otherwise the model's first public availability as known to
  the agent or found on the web. Not independently audited.
- Font: [Bricolage Grotesque](https://fontsource.org/fonts/bricolage-grotesque) (SIL Open Font License).

## How the pictures were picked

- Only answers to the standard prompt, except where a label says otherwise (one GPT-5-Codex run with an altered
  prompt, a Gemini 2.5 Deep Think run by a Hacker News reader with slightly different wording, and Kimi K2.6, which
  answered with an HTML page). Follow-ups ("now animate it"), the longer second prompt, photos and
  image-model output are left out.
- One stop per model release. Its picture is the default-effort run from the earliest post when the post says which
  run that is, else the middle of the published levels, else the only one. Other runs are shown beside it.
- 27 releases only appear in Simon's comparison grids; their pictures are cut out of those. Slide frames and
  screenshots around 12 other pictures are cropped away. One slide label (o3) is painted over. Pictures cut from grids are small and soft.
- Scores are not Simon's. Three models scored every picture without the model name, 0 to 5 each for pelican,
  bicycle, riding and polish: Claude Fable 5.2 (mean of two passes), GPT-6.2 Astra (via Codex) and Gemini 4 Neon
  (via Cursor). Each part shows the median of the three. Totals of 20 correlate 0.97 to 0.98 between raters; the
  three differ by 0.4 of a point per part on average.

## How it was made

- Model: Claude Fable 5.2, in Claude Code (inside T3 Code), with GPT-6.2 Astra (Codex) as advisor on the design.
- Sub-agents: about 125, in multi-agent workflows: reading the 163 posts, scoring pictures, cutting grids,
  checking release dates, reviewing the page.
- Tokens: about 6.8 million in sub-agents; the main session was not measured.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
