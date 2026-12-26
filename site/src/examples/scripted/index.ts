import type { ScriptedExample } from '../define';

const page = { kind: 'scripted', group: 'Interaction', tags: ['click'] } as const;

export const scripted: readonly ScriptedExample[] = [
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare'],
    id: 'bar-new-data',
    title: 'Bars that move to new data',
    summary:
      'Eight made-up teams and their points: give them new scores or sort them, and the bars move to their places.',
    notes: [
      'A chart animates unless told not to: given new data, bars move to their new heights, row for row.',
      'Pass a new array each time. The chart compares what it is given with what it drew, not the rows inside.',
      'animate takes a duration in milliseconds, and false draws each change at once.',
    ],
  },
  {
    ...page,
    id: 'click-pin',
    title: 'Click to pin',
    summary: 'Ten made-up cafes by price and rating: click a dot to pin it, and again to let it go.',
    notes: [
      'onClick gets what is within 20 px of the click or a dot it is inside, or null: its source is the index of the row in data, which names the cafe.',
      'selected names the rows to pick out by the series they belong to and their row in it, the hit’s row: they are outlined and the rest fade.',
      'The chart keeps nothing of this itself. The list of pinned rows is yours, and the chart draws what it is given.',
    ],
  },
  {
    ...page,
    id: 'bar-drill-down',
    title: 'Click a bar to drill down',
    summary:
      'Made-up orders by month: click a month to see its days below, and the empty plot to put them away.',
    notes: [
      'onClick gives the row of the bar, and null for a click on nothing, which clears the choice.',
      'selected keeps the clicked bar picked out while the second chart shows its days.',
      'The second chart is a chart of its own, given the rows of that month.',
    ],
  },
  {
    ...page,
    id: 'linked-crosshairs',
    title: 'Linked crosshairs',
    summary:
      'Made-up visits and errors over the same sixty days: point at one chart and the other shows the same day; zoom or pan one and the other follows.',
    notes: [
      'sync gives the charts one link by its key: what the pointer, a tap or the keys show on one, the other shows at the same day, its tooltip and crosshair included: the day nearest the pointer, which the chart pointed at names in its own tooltip too. Only x is shared, as the two y axes measure different things.',
      "sync needs import 'swiftplot/sync' once in the app; swiftplot/element/all and the CDN files with the charts have it. Without it a chart logs that it needs the import and is drawn on its own.",
      'view: true in { key, view } shares the window on x too: a zoom, a pan or a double-click to reset on one shows the same days on the other.',
      'pointer and onPointerChange still link charts by hand, for an app that moves the pointer itself: a chart shows the pointer it is given only while the reader’s own is not on it, and sends it to no link.',
    ],
  },
  {
    ...page,
    tags: ['time'],
    id: 'linked-line-bars',
    title: 'A line above bars of the same days',
    summary:
      'Two made-up weeks of visits as a line and signups as bars: point at a day on either chart and the other shows that day.',
    notes: [
      'Both charts are given sync: "week". On the line the day nearest the pointer is sent; the bars light that day’s bar and show its tooltip, and a bar pointed at puts the crosshair and the tooltip on the line at its day.',
      "sync needs import 'swiftplot/sync' once in the app; swiftplot/element/all and the CDN files with the charts have it.",
      'Days meet by value: the line’s dates and the dates behind the bars’ categories are the same instants. A day one chart lacks shows nothing on it, never the nearest day.',
      'Shared zoom: sync: { key, view: true } shares the window only between x axes of one kind, dates with dates, numbers with numbers, or categories of the same values in the same order. A time axis and categories are not, so zooming the line leaves the bars as they are.',
    ],
  },
  {
    ...page,
    id: 'series-hidden',
    title: 'Hide series from code',
    summary:
      'Three made-up series with checkboxes of your own beside the legend: either hides a series, and both agree.',
    notes: [
      'hidden names the series not drawn. Left out, the chart keeps the list itself as legend entries are clicked.',
      'onHiddenChange reports a click on the legend, so the checkboxes can follow it.',
      'The y axis fits the series that are shown.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['time'],
    id: 'line-dashed',
    title: 'Dashed forecasts, and a series picked out from outside',
    summary:
      'Thirty made-up days of three series, each dashed in its own way past today, and a row of buttons of your own that picks one out.',
    notes: [
      'dashFrom draws every line solid up to an x and dashed past it, here from today on, in its dash or else 6 px on and 6 off.',
      'dashes gives a line its own dash, by series id or as a list in order: [8, 4] is long dashes and [0, 6] dots, as the caps are round. dash would give every line one.',
      'focused draws one series on top and dims the others. Here pointing at or tabbing to a button sets it; the legend and the pointer on the chart win while they focus a series, and the prop shows again once they leave.',
      'A click pins a series: focused: { ids, pin: true } lights every series pinned, and keeps them lit while the pointer or the legend focuses another. A second click lets it go.',
      'With nothing pinned the app passes the name pointed at or null, not an empty list: [] would dim every series.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['large', 'zoom'],
    id: 'line-million',
    followsTheme: true,
    title: 'A line of a million points',
    summary: 'A random walk of a million steps as one line that stays quick to zoom and pan.',
    notes: [
      'data is an object of two typed arrays, x and y, so no row object is made for any of the million points.',
      'The line is cut to one minimum and maximum per pixel column of the chart, so a pan or a zoom redraws a path as wide as the plot, not a million points.',
      'Hold Ctrl or Cmd and scroll over the plot to zoom, or pinch on a touch screen; drag to pan.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['click'],
    id: 'line-hit',
    title: 'How far the pointer reaches',
    summary:
      'Made-up Kaplan–Meier curves of two arms of a trial and a histogram of thin bins, with a slider for how far from the pointer a step or a bin answers.',
    notes: [
      "A line answers the pointer: onHover and onClick get the row of the line within reach, and its mark's label names the line. hit: false turns that off.",
      'On a step line the row is the one whose level the step holds there, so the text matches the plateau pointed at; source is its index in data, to read the other columns by.',
      'reach is in CSS pixels, 20 when left out. A line is measured to its stroke and a bin to its drawn edge, 0 inside, so a bin two pixels wide answers from beside it. 0 answers only on contact, and Infinity anywhere in the plot.',
      'The crosshair and its dots stand on the row nearest the pointer only within the same reach of it: at 0 they show only with the pointer on the x of a row, here every second month, and at Infinity anywhere in the plot.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['time'],
    id: 'small-line',
    title: 'A small line chart, through plot()',
    summary:
      'A made-up day of requests by the hour: plot() and line() with a tooltip and keyboard access, and nothing else to load.',
    notes: [
      'tip is the text of both features: tooltip(tip) shows it at the pointer, and a11y(tip) reads the same words to a screen reader as the arrow keys step along the line.',
      'snap: Math.round makes the tooltip read a whole hour. Without it the box gives the value between two points.',
      'plot() has the light theme unless it is given one. BarePlot, the small component of React and Vue, follows the page.',
    ],
    guide: { href: '/guides/small-charts', label: 'Small charts' },
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['time'],
    id: 'loupe-own-badge',
    title: 'A loupe with a badge of your own',
    summary:
      'A made-up day of requests served, counted up every minute: the tooltip gives the total so far, and a loupe beside it the rate of that minute.',
    notes: [
      'plot() takes the loupe as loupe() in use, beside tooltip(): it reads the x the tooltip reads, and needs no import of its own.',
      'badge replaces the value the loupe writes at the top of its line. It is given what is read in the data’s own units, the x read, the value and the series’ label among them; here the app finds that minute’s row and writes its rate, which the chart does not compute.',
      'caption does the same for the x under the box; either may return null to show none.',
    ],
  },
  {
    ...page,
    id: 'overlay-tooltip',
    title: 'Your own markers and tooltip',
    summary:
      'Made-up cafes by price and rating: the name tags and the tooltip are the page’s own elements, kept over the chart.',
    notes: [
      'The chart keeps an overlay element for your own DOM. React children and the Vue slot render into it.',
      'onLayout gives the functions from values to pixels, first with the chart and again whenever its geometry changes.',
      'onHover gives what is under the pointer and the point to anchor a tooltip at, and null once the pointer leaves.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare', 'stack'],
    id: 'bar-geometry',
    followsTheme: true,
    title: 'Your own nodes on stacked bars',
    summary:
      'Made-up phones and laptops sold in two regions each quarter: the page puts a region’s letter under each stack and its total over it, and they move with the bars to new sales.',
    notes: [
      'import "swiftplot/geometry" once in the app, and onGeometry, the third argument of React’s children and the geometry of Vue’s slot say where the chart drew each row.',
      'box(series, row) is the box of a bar in CSS pixels, as drawn: after maxBarWidth, which holds these at 36 px while there is room, and the places of the stacks side by side. The letter stands under the middle of the stack, and the total on its top bar. A series hidden in the legend has no box, so both go by the one left, and the total leaves it out.',
      'transition gives the time and the curve of the chart’s own move, for a CSS transition on the nodes. It is null where the bars are there at once, as on a resize or on a second click before the first move ends, and then the nodes jump with them.',
      'Each node is kept by its series and its row, never by an item’s key, which is new in every geometry: a node made anew runs no transition.',
    ],
    guide: { href: '/guides/interaction#where-a-mark-drew-a-row', label: 'Where a mark drew a row' },
  },
  {
    ...page,
    id: 'hover-own-tooltip',
    title: 'Your own tooltip',
    summary:
      'Made-up bookings of a cinema over a week: the tooltip is the page’s own card, and checkboxes switch the dim, the crosshair and the colour of the bar pointed at.',
    notes: [
      'tooltip: false takes away the built-in box alone: the dim and the crosshair stay, as dim: false and crosshair: false take those away.',
      'onHover gives the bar under the pointer, whose source is its row in data, and the point to put the card at. beside() turns that point into a CSS transform that stands the card beside it, inside the chart, as the built-in tooltip stands, with no measuring.',
      'The card is placed from onLayout too: a resize can change the room and leave the point where it is.',
      'hoverColor fills the bar under the pointer. The line across takes the place of a bar within 30 px of it, and onHover gives its row as it gives a bar’s, so the card names the night either way.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['time'],
    id: 'card-and-loupe',
    title: 'Your card and the loupe',
    summary:
      'A made-up day of response times, minute by minute: the tooltip is the page’s own card, and a loupe that keeps clear of it.',
    notes: [
      'beside() stands the card by the point, above it in the lower half of the chart and below it in the upper. The loupe’s place is a function, called at each move, that puts the loupe across the point from the card, or past the card where there is no room across.',
      'at.hit is the point onHover gives the card, so the two go by one point. x and y are not: along x they are the pointer’s x and the top of the plot.',
      'The card stands by the nearest point of the two lines and writes the minute at the pointer’s x, the one the crosshair and the loupe read.',
      'The card has a max-height, 72 px here, so the function knows the room it may take without measuring it. The loupe then shows at every point of a chart at least 182 px wide, its own width, and 292 px high: twice its own 92 px, the 72, and 36 px of gaps.',
      'A click pins the loupe while the card goes on with the pointer, so there the two can meet, the loupe on top. reach: Infinity keeps the card shown wherever the pointer is in the plot.',
    ],
    guide: {
      href: '/guides/interaction#keep-the-loupe-clear-of-your-card',
      label: 'Keep the loupe clear of your card',
    },
  },
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare'],
    id: 'css-variables',
    title: 'Light and dark by CSS variables',
    summary:
      'Five made-up teams and their points: the bars and the theme name CSS variables, and a button changes them.',
    notes: [
      'A colour given as var(--name) is read where the chart stands, so it can come from any element around it.',
      'A changed variable is seen once theme is replaced with another object, even one of the same colours.',
      'In React keep the theme objects outside the component: one made in each render has the variables read each time.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Line',
    tags: ['time'],
    id: 'own-design',
    followsTheme: true,
    title: 'A design of your own',
    summary:
      'Made-up monthly visits, signups and orders as a line, three lines and bars, with buttons for named designs and a Random one: every part of the look, the colours, the curve, the line width, the tint, the dots, the bar corners and the grid, is a prop.',
    notes: [
      'A design is a plain object of props: theme gives the five colours of the text, ticks, grid, surface and border, colors those of the series, curve, lineWidth, fill and points shape the lines, radius and maxBarWidth the bars, grid picks the grid lines and dim the fade of the series not pointed at.',
      'Default passes none of them. 0.18 gives back the look of 0.18: straight lines 1.5 px wide with no tint, and square bars. Tile is sparkline: true, which the bars do not take, so they keep their axes.',
      'The face and the size of the text come from CSS on the box: font-family, and --swiftplot-font-size, which refresh() reads again.',
      'A click makes one update() per chart, so the charts move to the new design by their own animation. update() keeps what it is not given, so a key the new design leaves out is passed as undefined.',
      'Random draws each part from bounded choices: a light or dark surface, text at 4.5:1 or more on it, series colours of hues spread round the wheel at 3:1 or more, a curve, a width, a tint, a radius and a grid.',
    ],
    guide: { href: '/guides/themes-and-colours', label: 'Themes and colours' },
  },
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare'],
    id: 'css-defaults',
    followsTheme: true,
    title: 'Colours and a font set once in CSS',
    summary:
      'Made-up web and app visits by month in two charts that take their greys and series colours from one CSS rule, and a button that re-brands the right one with a class.',
    notes: [
      'Neither chart is given theme or colors: they take --swiftplot-text, -muted, -grid and --swiftplot-color-1 and -2 from the rule on the element around them.',
      'The class sets other colours, a font family and --swiftplot-font-size: 14px on the right chart’s section. Its text takes the family at once, and the colours, the size and the layout follow refresh().',
      'It also gives one kind of text a font of its own: --swiftplot-tick-font-weight: 600 bolds the ticks, and --swiftplot-legend-font-style: italic slants the legend. font: { tick } or { legend } on the chart wins over them.',
      'The greys are light-dark() pairs, so the charts follow the page’s light or dark colour-scheme.',
    ],
  },
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare'],
    id: 'text-fonts',
    followsTheme: true,
    title: 'Fonts by role',
    summary:
      'A made-up shop’s revenue by channel each quarter, with switches that give the ticks, the axis titles, the values on the bars, the legend and the target line’s text a weight or a size of their own, from the font prop or from CSS.',
    notes: [
      'font takes the chart’s weight, size and style, and each kind of text’s own: tick, axisTitle, dataLabel, legend and annotation. A role’s own wins over the chart’s.',
      'The chart lays its text out in these fonts: a bold tick widens the margin it needs, and a larger value label takes more room over its bar.',
      'From CSS puts a class on the chart’s section that sets --swiftplot-tick-font-weight: 600 and a variable for each other role, and calls refresh(). A role’s prop wins over its variable, so a role switched to bold or larger keeps it; the variable wins over the whole chart’s weight.',
      'The family is the page’s, inherited as any text’s; font sets no family.',
      'The revenue is made up for this page.',
    ],
  },
  {
    ...page,
    tags: ['time'],
    id: 'download-png',
    title: 'Download a PNG',
    summary: 'Eight made-up weeks of visits and signups, and a button that saves the chart as a picture.',
    notes: [
      'toBlob takes the chart: its handle in JavaScript, the ref of the component in React and Vue.',
      'The picture holds the lines, the axes and the legend, and leaves out the tooltip. It is taken in the call.',
      'Fonts are yours to wait for: document.fonts.ready, before the call. scale: 2 gives twice the pixels.',
    ],
  },
  {
    ...page,
    tags: ['time'],
    id: 'custom-element',
    title: 'A chart as an HTML element',
    summary: 'Eight made-up weeks of visits and signups, drawn by a <swift-plot> element given a spec.',
    notes: [
      'define() registers the chart functions a spec may name. swiftplot/element/all registers all sixteen, for a page with no build step.',
      'spec is { chart, props }, set as a property or as a JSON attribute. Each spec replaces the last whole; functions go through the property only.',
      'In Vue, tell the compiler the tag is an element: compilerOptions.isCustomElement = tag => tag === "swift-plot".',
    ],
  },
  {
    kind: 'scripted',
    group: 'Bar',
    tags: ['compare'],
    id: 'axis-tick-padding',
    title: 'Room under the axis',
    summary:
      'Five made-up regions and their sales, with a symbol for each trend between the axis and its labels, placed from onLayout.',
    notes: [
      "xAxis.tickPadding is the gap in CSS pixels from the plot's edge to the tick labels, 8 when left out, scaled with the font; here 26 leaves a row for the symbols. yAxis and y2Axis take it too, and 0 puts the labels at the edge.",
      'The margin is fitted with it, so the plot shrinks by what the padding adds; a margin you set is kept as given, and the labels still move.',
      'onLayout gives height and margin, so the bottom of the plot is height - margin.bottom, and xPx gives each category its middle: category i is at xPx(i).',
      'The sales are made up for this page.',
    ],
  },
];
