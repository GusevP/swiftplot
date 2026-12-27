const input = document.querySelector<HTMLInputElement>('.find')!;
const count = document.querySelector<HTMLElement>('.count')!;
const browse = document.querySelector<HTMLElement>('.browse')!;
const cards = [...browse.querySelectorAll<HTMLElement>('.group .cards a')].map(card => {
  const words = [...card.querySelectorAll(':scope > :is(b, span)')].map(el => el.textContent);
  const text = [card.dataset.chart, ...words].join(' ').toLowerCase();
  return { card, text: `${text} ${text.replaceAll('colour', 'color')}` };
});

function draw() {
  const query = input.value.trim();
  const words = query.toLowerCase().split(/\s+/);
  let found = 0;
  for (const { card, text } of cards) {
    card.hidden = !words.every(word => text.includes(word));
    if (!card.hidden) found++;
  }
  browse.toggleAttribute('data-found', query !== '');
  count.textContent = !query
    ? ''
    : found
      ? `${found === 1 ? '1 example matches' : `${found} examples match`} “${query}”`
      : `No example matches “${query}”. Try a chart, such as pie, or a feature, such as tooltip or zoom.`;
}

input.addEventListener('input', draw);
input.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  input.value = '';
  draw();
});
// A browser that goes back to this page puts the query back after this script has run, with no input event.
addEventListener('pageshow', draw);
draw();
