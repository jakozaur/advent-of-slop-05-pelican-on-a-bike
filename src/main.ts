import '@fontsource-variable/bricolage-grotesque/wdth.css';
import './style.css';
import raw from './data.json';

// One run of the prompt: a picture and where it came from.
type Variant = {
  img: string; // file in ./pelicans/
  w: number;
  h: number;
  label: string; // effort level or run, '' for the plain one
  alt: string;
  post: string; // address of Simon Willison's post
  parts: Parts; // the score: the median of the three raters, part by part
  by: Record<RaterId, Parts>; // what each rater gave
};

type Parts = [number, number, number, number]; // pelican, bicycle, riding, polish: 0 to 5 each
type RaterId = 'fable' | 'astra' | 'neon';

// The three models that scored every picture, none told which model drew it.
const raters: [RaterId, string][] = [
  ['fable', 'Claude Fable 5.2'],
  ['astra', 'GPT-6.2 Astra'],
  ['neon', 'Gemini 4 Neon'],
];

// One model release, with every run of it that was pictured. `rep` is the run shown in the timeline.
type Release = {
  id: string;
  model: string;
  vendor: string;
  lab: string; // the lab's own name, when `vendor` is "Other"
  date: string; // YYYY-MM-DD
  dateKind: 'release' | 'published';
  rep: number;
  variants: Variant[];
};

const all = raw as Release[];

const colors: Record<string, string> = {
  Anthropic: '#c2552d',
  OpenAI: '#1b1b1b',
  Google: '#2c6bdc',
  Meta: '#7b4fd0',
  Alibaba: '#d99a00',
  DeepSeek: '#0e98a3',
  Mistral: '#df3c6c',
  'Z.ai': '#3f9440',
  Moonshot: '#7d8794',
  Other: '#a98a63',
};
const color = (vendor: string): string => colors[vendor] ?? colors.Other!;

const el = <T extends Element>(id: string): T => {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`Missing #${id} in index.html`);
  return found as unknown as T;
};
const svgEl = (name: string, attrs: Record<string, string | number>): SVGElement => {
  const made = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) made.setAttribute(key, String(value));
  return made;
};

const frame = el<HTMLImageElement>('frame');
const peekTag = el<HTMLElement>('peekTag');
const chart = el<SVGSVGElement>('chart');
const scrub = el<HTMLInputElement>('scrub');
const playButton = el<HTMLButtonElement>('play');
const speed = el<HTMLSelectElement>('speed');
const peek = el<HTMLButtonElement>('peek');
const position = el<HTMLOutputElement>('position');
const variantsBox = el<HTMLElement>('variantsBox');
const variantThumbs = el<HTMLElement>('variants');

const src = (variant: Variant): string => `./pelicans/${variant.img}`;
const total = (variant: Variant): number => variant.parts.reduce((sum, part) => sum + part, 0);
const repOf = (release: Release): Variant => release.variants[release.rep]!;
const day = (date: string): number => Date.parse(`${date}T00:00:00Z`);
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// What is on screen.
let frontierOnly = true;
let lab: string | null = null;
let shown: Release[] = all;
let index = 0;
let variantIndex = 0;
let playing = false;
let timer: number | undefined;
let request = 0; // rises with every picture asked for, so a slow one cannot replace a later one

const loaded = new Map<string, Promise<void>>();
const load = (address: string): Promise<void> => {
  let pending = loaded.get(address);
  if (pending === undefined) {
    const image = new Image();
    image.src = address;
    pending = image.decode().catch(() => {
      loaded.delete(address);
      throw new Error(`Could not load ${address}`);
    });
    loaded.set(address, pending);
  }
  return pending;
};

// One row of the score. The bar is solid up to the median, lighter from the lowest rating up to it,
// and faint from it up to the highest, so the spread between the three raters shows without a legend.
const pips = (id: string, median: number, given: number[]): void => {
  const host = el<HTMLElement>(id);
  const low = Math.min(...given);
  const high = Math.max(...given);
  host.replaceChildren();
  for (let i = 0; i < 5; i += 1) {
    const pip = document.createElement('i');
    const at = (value: number): string => `${Math.min(1, Math.max(0, value - i)) * 100}%`;
    pip.style.background =
      `linear-gradient(90deg, var(--bill) ${at(low)}, var(--bill-low) ${at(low)} ${at(median)}, ` +
      `var(--bill-high) ${at(median)} ${at(high)}, var(--line) ${at(high)})`;
    host.append(pip);
  }
  const each = raters.map(([, name], rater) => `${name}: ${given[rater]}`);
  const row = host.parentElement!;
  row.dataset.tip = each.join('\n');
  row.setAttribute('aria-label', `${row.dataset.name}: ${median} of 5, the median. ${each.join(', ')}.`);
};

const showPicture = async (variant: Variant): Promise<void> => {
  const mine = (request += 1);
  try {
    await load(src(variant));
  } catch {
    return; // the picture before stays; the caption already names what was asked for
  }
  if (mine !== request) return;
  frame.src = src(variant);
  frame.alt = variant.alt;
  frame.width = variant.w;
  frame.height = variant.h;
};

const showCaption = (variant: Variant): void => {
  const [pelican, bicycle, riding, polish] = variant.parts;
  el<HTMLElement>('total').textContent = String(total(variant));
  const sums = raters.map(([rater, name]) => `${name}: ${variant.by[rater].reduce((sum, part) => sum + part, 0)}`);
  const totalRow = el<HTMLElement>('totalRow');
  totalRow.dataset.tip = sums.join('\n');
  totalRow.setAttribute('aria-label', `Score: ${total(variant)} of 20, from medians. Each rater's own total: ${sums.join(', ')}.`);
  const given = (part: number): number[] => raters.map(([rater]) => variant.by[rater][part]!);
  pips('pPelican', pelican, given(0));
  pips('pBicycle', bicycle, given(1));
  pips('pRiding', riding, given(2));
  pips('pPolish', polish, given(3));
  el<HTMLElement>('run').textContent = variant.label;
  const post = el<HTMLAnchorElement>('post');
  post.href = variant.post;
  const [, year, month, date] = /\/(\d{4})\/(\w{3})\/(\d+)\//.exec(variant.post) ?? [];
  post.textContent = year === undefined ? 'his post' : `post of ${date} ${month} ${year}`;
};

// --- The chart: one dot per release, by date and score. It is also the map of where the player is. ---

const box = { left: 34, right: 990, top: 12, bottom: 196 };
const first = Math.min(...all.map((release) => day(release.date)));
const last = Math.max(...all.map((release) => day(release.date)));
const x = (date: string): number => box.left + ((day(date) - first) / (last - first)) * (box.right - box.left);
const y = (score: number): number => box.bottom - (score / 20) * (box.bottom - box.top);

const dots = new Map<string, SVGElement>();
const frontier = svgEl('path', { class: 'frontier' });
const cursor = svgEl('circle', { class: 'cursor', r: 9 });

const drawChart = (): void => {
  for (const score of [0, 5, 10, 15, 20]) {
    chart.append(svgEl('line', { class: 'grid', x1: box.left, x2: box.right, y1: y(score), y2: y(score) }));
    const label = svgEl('text', { class: 'axis', x: box.left - 8, y: y(score) + 4, 'text-anchor': 'end' });
    label.textContent = String(score);
    chart.append(label);
  }
  const from = new Date(first);
  for (let month = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1)); month.getTime() <= last; ) {
    const at = box.left + ((month.getTime() - first) / (last - first)) * (box.right - box.left);
    const january = month.getUTCMonth() === 0;
    chart.append(svgEl('line', { class: 'tick', x1: at, x2: at, y1: box.bottom, y2: box.bottom + (january ? 10 : 5) }));
    if (january || month.getUTCMonth() === 6) {
      const label = svgEl('text', { class: 'axis', x: at, y: box.bottom + 24, 'text-anchor': 'middle' });
      label.textContent = january ? String(month.getUTCFullYear()) : 'July';
      chart.append(label);
    }
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
  }
  chart.append(frontier);
  for (const release of all) {
    const dot = svgEl('circle', {
      class: 'dot',
      cx: x(release.date),
      cy: y(total(repOf(release))),
      r: 4.5,
      fill: color(release.vendor),
      'data-id': release.id,
    });
    const title = svgEl('title', {});
    title.textContent = `${release.model}: ${total(repOf(release))} of 20`;
    dot.append(title);
    dots.set(release.id, dot);
    chart.append(dot);
  }
  chart.append(cursor);
};

const drawFrontier = (): void => {
  let best = -1;
  let path = '';
  for (const release of shown) {
    const score = total(repOf(release));
    if (score <= best) continue;
    path += path === '' ? `M${x(release.date)},${y(score)}` : `H${x(release.date)}V${y(score)}`;
    best = score;
  }
  if (path !== '') path += `H${box.right}`;
  frontier.setAttribute('d', path);
};

// --- Showing a release ---

let run = 0; // rises with every play and pause, so a timer from an earlier run cannot carry on
let touched = false; // the visitor has used a control

// The address follows where the visitor stops, not every frame: browsers limit how often it may change.
const remember = (): void => {
  const release = shown[index];
  if (release === undefined) return;
  try {
    history.replaceState(null, '', `#${release.id}`);
  } catch {
    // Throttled: the address stays one stop behind.
  }
};

const pause = (): void => {
  playing = false;
  touched = true;
  run += 1;
  window.clearTimeout(timer);
  playButton.textContent = index >= shown.length - 1 ? 'Play again' : 'Play';
  remember();
};

const show = (announce: boolean): void => {
  const release = shown[index]!;
  variantIndex = release.rep;
  const variant = repOf(release);
  void showPicture(variant);
  showCaption(variant);
  peekTag.hidden = true;

  el<HTMLElement>('date').textContent = longDate.format(day(release.date));
  el<HTMLElement>('dateKind').textContent = release.dateKind === 'published' ? '(published)' : '';
  // Read out only what the visitor picked, not every frame of the film.
  el<HTMLElement>('model').setAttribute('aria-live', announce ? 'polite' : 'off');
  el<HTMLElement>('model').textContent = release.model;
  el<HTMLElement>('vendor').textContent = release.vendor === 'Other' ? release.lab : release.vendor;
  el<HTMLElement>('vendorDot').style.background = color(release.vendor);

  variantsBox.hidden = release.variants.length < 2;
  variantThumbs.replaceChildren();
  if (release.variants.length > 1) {
    el<HTMLElement>('variantsTitle').textContent = `${release.variants.length} runs of this model`;
    release.variants.forEach((run, at) => {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.setAttribute('aria-pressed', String(at === variantIndex));
      const image = document.createElement('img');
      image.src = src(run);
      image.alt = '';
      image.loading = 'lazy';
      const name = document.createElement('span');
      name.textContent = run.label === '' ? 'default' : run.label;
      thumb.title = name.textContent;
      thumb.append(image, name);
      thumb.addEventListener('click', () => {
        pause();
        variantIndex = at;
        for (const other of variantThumbs.children) other.setAttribute('aria-pressed', String(other === thumb));
        void showPicture(run);
        showCaption(run);
      });
      variantThumbs.append(thumb);
    });
  }

  scrub.value = String(index);
  scrub.setAttribute('aria-valuetext', `${release.model}, ${longDate.format(day(release.date))}`);
  position.textContent = `${index + 1} of ${shown.length}`;
  cursor.setAttribute('cx', String(x(release.date)));
  cursor.setAttribute('cy', String(y(total(variant))));
  cursor.setAttribute('stroke', color(release.vendor));
  if (!playing) {
    playButton.textContent = index >= shown.length - 1 ? 'Play again' : 'Play';
    remember();
  }

  // The next two, so the film does not wait for the network.
  for (const ahead of shown.slice(index + 1, index + 3)) void load(src(repOf(ahead))).catch(() => undefined);
};

const go = (to: number, announce: boolean): void => {
  index = Math.max(0, Math.min(shown.length - 1, to));
  show(announce);
};

// --- Playing ---

const tick = (): void => {
  const mine = run;
  timer = window.setTimeout(async () => {
    if (!playing || mine !== run) return;
    if (index >= shown.length - 1) return pause();
    const upcoming = shown[index + 1]!;
    // Wait for the picture, so the name never runs ahead of it.
    await load(src(repOf(upcoming))).catch(() => undefined);
    if (!playing || mine !== run) return;
    go(index + 1, false);
    if (index >= shown.length - 1) return pause();
    tick();
  }, Number(speed.value));
};

const play = (): void => {
  if (index >= shown.length - 1) go(0, false);
  run += 1;
  touched = true;
  playing = true;
  playButton.textContent = 'Pause';
  window.clearTimeout(timer);
  tick();
};

// --- Showing one lab ---

// The film, unless asked for everyone: the releases that matched or came near the best pelican of their day.
// The bar starts at the record itself and eases to 71% of it by the last release, when good pelicans are common.
const nearRecord = new Set<Release>();
{
  let best = -1;
  all.forEach((release, at) => {
    const score = total(repOf(release));
    if (score >= (1 - 0.29 * (at / (all.length - 1))) * best) nearRecord.add(release);
    best = Math.max(best, score);
  });
}

const inFilm = (release: Release, vendor: string | null): boolean =>
  (!frontierOnly || nearRecord.has(release)) && (vendor === null || release.vendor === vendor);

const applyFilter = (): void => {
  const current = shown[index];
  shown = all.filter((release) => inFilm(release, lab));
  for (const release of all) {
    const dot = dots.get(release.id)!;
    dot.classList.toggle('dim', lab !== null && release.vendor !== lab);
    dot.classList.toggle('off', frontierOnly && !nearRecord.has(release));
  }
  for (const chip of el<HTMLElement>('modes').children) {
    chip.setAttribute('aria-pressed', String(((chip as HTMLElement).dataset.mode === 'film') === frontierOnly));
  }
  for (const chip of el<HTMLElement>('vendors').children as Iterable<HTMLButtonElement>) {
    const vendor = chip.dataset.vendor === '' ? null : chip.dataset.vendor!;
    const count = all.filter((release) => inFilm(release, vendor)).length;
    chip.setAttribute('aria-pressed', String(vendor === lab));
    chip.disabled = count === 0;
    chip.lastChild!.textContent = `${chip.dataset.name} ${count}`;
  }
  scrub.max = String(shown.length - 1);
  drawFrontier();
  // Stay on the same release if it is still there, else start this story from its beginning.
  const kept = current === undefined ? -1 : shown.indexOf(current);
  go(kept === -1 ? 0 : kept, true);
};

const drawFilter = (): void => {
  for (const [mode, name] of [
    ['film', `Near the record ${nearRecord.size}`],
    ['all', `Every pelican ${all.length}`],
  ] as const) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.mode = mode;
    chip.textContent = name;
    chip.addEventListener('click', () => {
      pause();
      frontierOnly = mode === 'film';
      // A lab with nobody near the record has no film of its own.
      if (lab !== null && !all.some((release) => inFilm(release, lab))) lab = null;
      applyFilter();
    });
    el<HTMLElement>('modes').append(chip);
  }

  const host = el<HTMLElement>('vendors');
  const counts = new Map<string, number>();
  for (const release of all) counts.set(release.vendor, (counts.get(release.vendor) ?? 0) + 1);
  const names = [...counts.keys()].sort(
    (a, b) => Number(a === 'Other') - Number(b === 'Other') || counts.get(b)! - counts.get(a)!,
  );
  for (const vendor of ['', ...names]) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.dataset.vendor = vendor;
    chip.dataset.name = vendor === '' ? 'All labs' : vendor === 'Other' ? 'Other labs' : vendor;
    if (vendor !== '') {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = color(vendor);
      chip.append(dot);
    }
    chip.append('');
    chip.addEventListener('click', () => {
      pause();
      lab = vendor === '' ? null : vendor;
      applyFilter();
    });
    host.append(chip);
  }
};

// --- Hold to see the release before ---

const peekAt = (on: boolean): void => {
  if (on && index === 0) return;
  if (!on && peekTag.hidden) return;
  if (on) pause();
  peekTag.hidden = !on;
  const release = shown[on ? index - 1 : index]!;
  void showPicture(on ? repOf(release) : release.variants[variantIndex]!);
};

// --- Wiring ---

drawChart();
drawFilter();
el<HTMLElement>('count').textContent = String(all.length);
el<HTMLElement>('filmCount').textContent = String(nearRecord.size);

playButton.addEventListener('click', () => (playing ? pause() : play()));
el<HTMLButtonElement>('prev').addEventListener('click', () => {
  pause();
  go(index - 1, true);
});
el<HTMLButtonElement>('next').addEventListener('click', () => {
  pause();
  go(index + 1, true);
});
scrub.addEventListener('input', () => {
  pause();
  go(Number(scrub.value), true);
});
speed.addEventListener('change', () => {
  if (playing) play();
});
chart.addEventListener('click', (event) => {
  const id = (event.target as Element).closest('.dot')?.getAttribute('data-id');
  if (id == null) return;
  pause();
  const release = all.find((one) => one.id === id)!;
  if (!shown.includes(release)) {
    // A dot outside the film: widen the film just enough to hold it.
    if (!nearRecord.has(release)) frontierOnly = false;
    if (lab !== null && release.vendor !== lab) lab = null;
    applyFilter();
  }
  go(shown.indexOf(release), true);
});

peek.addEventListener('pointerdown', () => peekAt(true));
for (const end of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) peek.addEventListener(end, () => peekAt(false));
peek.addEventListener('keydown', (event) => {
  if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) peekAt(true);
});
peek.addEventListener('keyup', () => peekAt(false));
peek.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('keydown', (event) => {
  const target = event.target as HTMLElement;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (target.closest('button, select, input, a, advent-badge') !== null) return;
  if (event.key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    if (playing) pause();
    else play();
  } else if (event.key === 'ArrowLeft') {
    pause();
    go(index - 1, true);
  } else if (event.key === 'ArrowRight') {
    pause();
    go(index + 1, true);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// A link to one pelican opens on it and stays there. Otherwise the film starts by itself, unless motion is unwelcome.
const linked = all.find((release) => release.id === location.hash.slice(1));
if (linked !== undefined && !nearRecord.has(linked)) frontierOnly = false;
applyFilter();
const wanted = linked === undefined ? -1 : shown.indexOf(linked);
if (wanted !== -1) go(wanted, false);
if (wanted === -1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  void load(src(repOf(shown[0]!))).then(
    () => {
      if (!touched && !document.hidden) play();
    },
    () => undefined,
  );
}
