import type { AnimateOptions } from '../features/animate.js';
import type { BrushOptions } from '../features/brush.js';
import type { FontOptions } from '../features/fonts.js';
import type { ClickReport, HoverReport, PointerReport } from '../features/onHover.js';
import type { GeometryReport } from '../features/geometry.js';
import type { LayoutReport } from '../features/onLayout.js';
import type { LegendOptions } from '../features/legend.js';
import type { LoupeOptions } from '../features/loupe.js';
import type { NavigatorOptions } from '../features/navigator.js';
import type { NoteOptions } from '../features/notes.js';
import type { TooltipSeries, TooltipText } from '../features/tooltip.js';
import type { ZoomOptions } from '../features/zoom.js';
import type { Center } from '../marks/arcs.js';
import type { AnnotationText, ZoneOptions } from '../marks/rule.js';
import type { Nested } from '../marks/tree.js';
import type { Gradient, Paint } from '../paint.js';
import type { ColorScale } from '../scales/color.js';
import type { TimeOptions } from '../scales/time.js';
import type { Theme } from '../theme.js';
import type { Link } from '../sync.js';
import type { Axis, Col, DotShape, Options, Span } from '../types.js';
import type { Accessor, Data } from './source.js';

type AxisProps = {
  /** The axis title, and the axis' name in the description, tooltip and table. Left out, there is no title unless a single y series given as `{ field, label }` titles the axis of its values, and the axis is named by its field. `false` hides the title and keeps that name. */
  label?: string | false;
  /** The gap in px between the plot's edge and the tick text, from 0 up; the margin grows with it unless `margin` sets that side. Left out, 8 px scaled with the font size. */
  tickPadding?: number;
};
export type YAxisProps = AxisProps & {
  /** Ticks at the multiples of this, thinned to every k-th when their labels do not fit, or with `integer` or `maxTicks` as those of an axis without `step`; horizontal bars' categories ignore it. */
  step?: number;
  /** `true`: no tick step under 1. Left out, whole values have whole ticks where two or more are in view, unless `step` or `ticks` is given; `false` takes that off. Horizontal bars' categories ignore it, and a log scale throws on `true`. */
  integer?: boolean;
  /** At most this many ticks, 2 or more, at any chart size: the ends move to the finest step of 1, 2 or 5 times a power of ten that gives no more, and those in `domain` stay; one more tick where it is 2 and zero lies between the ends. Horizontal bars' categories ignore it, and a log scale throws on it. */
  maxTicks?: number;
  /** Ticks at exactly these numbers, real values on a log scale: each inside the domain is drawn and none thinned; not with `step`, `integer` or `maxTicks`, and a text y and horizontal bars' categories throw on it. */
  ticks?: readonly number[];
  /** The text of each tick, and of the values in the tooltip: a function, or number format options such as `{ style: 'currency', currency: 'EUR' }` in the chart's `locale`, else in en-US. Horizontal bars' categories and a text y ignore a function and throw on options. */
  format?: ((v: number) => string) | Intl.NumberFormatOptions;
  /** The text of the values in the tooltip, the live region, the table and an error bar's ends, apart from the ticks and bar value labels, which keep `format`: a function, or number format options as `format` takes them; it writes a histogram's cumulative share. Left out, `format` writes them, and a cumulative share is a percent. Horizontal bars' categories and a text y ignore a function and throw on options. */
  valueFormat?: ((v: number) => string) | Intl.NumberFormatOptions;
  /** Which series the automatic extent covers: those shown, all of them, or those inside the x window; horizontal bars' categories ignore it. @default 'shown' */
  fit?: Axis['fit'];
  /** 'nice' widens the extent to whole steps, 'data' keeps it exact; `[0, 'nice']` fixes one end and fits the other; horizontal bars' categories ignore it, but reject one open end. @default 'nice' */
  domain?: Axis['domain'];
};
type Reversed = {
  /** Runs the categories of y up from the bottom, the first lowest, where a list of them reads from the top: for an ordered scale such as Low, Medium, High. Horizontal bars' categories and a text y take it; a y of numbers or dates and upright bars throw. @default false */
  reverse?: boolean;
};
type TurnedAxisProps = AxisProps & {
  /** Turns the tick text by this many degrees, -90 to 90, each label ending at its tick. @default 0 */
  rotate?: number;
};
export type XAxisProps = TurnedAxisProps & {
  /** On numbers, ticks at the multiples of this, thinned to every k-th when their labels do not fit, or with `integer` or `maxTicks` as those of an axis without `step`; dates, text and upright bars ignore it. */
  step?: number;
  /** On numbers, whole ticks as on `yAxis`; dates, text and upright bars ignore it. */
  integer?: boolean;
  /** On numbers, at most this many ticks, 2 or more, at any chart size: the ends move to the finest step of 1, 2 or 5 times a power of ten that gives no more, and those in `domain` stay; one more tick where it is 2 and zero lies between the ends. Dates, text and upright bars ignore it. */
  maxTicks?: number;
  /** Ticks at exactly these numbers, or dates as a rule's `x` takes them: each inside the domain is drawn and none thinned, a number with every digit it has, where the tooltip cuts it at 15, unless `format` is given; not with `step`, `integer`, `maxTicks` or `unit`, and text and upright bars throw on it. */
  ticks?: readonly XValue[];
  /** On numbers and dates, the text of each tick and of x in a scatter's or histogram's tooltip; text and upright bars ignore it. On numbers it may be number format options as on `yAxis`, which dates, text and upright bars throw on. */
  format?: ((v: number) => string) | Intl.NumberFormatOptions;
  /** The text of x in the tooltip, the live region and the table of a line, area, scatter, combo, histogram or candlestick chart, apart from the ticks, and of horizontal bars' values, and what a navigator tells a screen reader: a function, or on numbers number format options as `format` takes them. Left out, a scatter's or histogram's x is written in `format`, and a line's, area's, combo's or candlestick's title as without either. Dates, text and upright bars throw on options; text and upright bars ignore a function. */
  valueFormat?: ((v: number) => string) | Intl.NumberFormatOptions;
  /** On numbers and dates, which series the automatic extent covers: those shown or all of them; text and upright bars ignore it. @default 'shown' */
  fit?: Axis['fit'];
  /** On numbers 'nice' widens to whole steps, 'data' keeps it exact and `[0, 'nice']` fixes one end; left out it is 'nice', but a line, an area and a combo with no bars end at the last value shown; dates fit the data unless given `[from, to]`, each a `Date`, ms or ISO text such as `'2026-10-01'`, read in the chart's zone as `ticks` are. Text that is no date throws, as do dates as text on an x of numbers and any dates on text or bars; a `Date` on an x of numbers is passed over, its end fitted to the data. Text and upright bars ignore the rest, but reject one open end. */
  domain?: Axis['domain'] | readonly [XValue, XValue];
  /** Reads dates without a zone, and labels the axis, in UTC; `false` uses local time, except on bars, which are UTC unless given `timeZone`. @default true */
  utc?: boolean;
  /** An IANA zone, such as `'Europe/Paris'`, in place of `utc`: dates without an offset are read in it, and the axis, tooltip and table are written in it, bars' date categories too. With `utc`, or a name the browser does not know, it throws. */
  timeZone?: string;
  /** Puts date ticks on the boundaries of this unit, and writes the tooltip title, live region and table to it: `'day'` or coarser as dates, finer with the time. Left out, the step is chosen for the span shown, and titles are dates when no two different times fall on one date in the zone, and they are either at one time of day there or a whole number of days apart; a single row too. */
  unit?: TimeOptions['unit'];
  /** With `unit`, a tick every this many units. @default 1 */
  every?: number;
};

type Gridded = {
  /** Which grid lines to draw: 'x' the vertical ones at the x ticks, 'y' the horizontal ones at the y ticks, 'both' both, `true` those of the value axis, y or on horizontal bars x; `false` leaves them out and keeps the ticks and their text. A hidden axis takes its lines with it; another string throws. @default true */
  grid?: boolean | 'x' | 'y' | 'both';
};
export type Axes = Gridded & {
  /** Settings for the x axis; which apply depends on whether x is numbers, dates or text. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
  xAxis?: false | XAxisProps;
  /** Settings for the y axis. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
  yAxis?: false | YAxisProps;
  /** Zoom and pan, or their options. @default false */
  zoom?: boolean | ZoomOptions;
  /** A strip under the x axis that draws the whole data, small, with a window on the part shown, which drags and resizes by mouse, touch and keyboard, or its options. It takes its height from the chart's. Needs `swiftplot/navigator` imported once in the app. Horizontal bars throw on it. @default false */
  navigator?: boolean | NavigatorOptions;
  /**
   * The part of each axis shown, in its values; kept by the chart unless given. On an x of dates each end of `x` is a
   * `Date`, ms or ISO text such as `'2026-10-01'`, read in the chart's zone, a day alone as its midnight. The bars of
   * `barChart` stand in slots, the first at 0: two dates show from the first to the last slot whose date lies between
   * them, both included, with the slots that stand between those, or the whole axis where there is none, and two numbers
   * are places in the slots. Text that is no date throws, as do dates as text on an x of numbers or text, and on bars of
   * dates a date beside a number; a window of `Date`s on an x of numbers or text is passed over, and the whole axis shown.
   */
  view?: { x?: readonly [XValue, XValue]; y?: Span; y2?: Span };
  /** Called with the window shown once zoom, pan or `follow` has moved it, in numbers `view` takes back: ms on an x of dates, places in the slots on bars; never for update(). */
  onViewChange?: Options['onViewChange'];
};

export type Following = {
  /** Keeps an x window on the newest data: when new data comes while the window's right edge is at the newest x, the window moves to the new end at the same width and `onViewChange` reports it. A window panned back stays, one panned to the end again follows, and nothing moves while a pointer is pressed on the chart; an x with no window (no `view.x`, not zoomed or panned) grows with the data as without it. An x of text throws. @default false */
  follow?: boolean;
};

type Aligned = {
  /** 'zero' puts zero at the same height on y and y2, widening each to take it in; a number given in `domain` is never moved, and both axes must be linear. */
  align?: 'zero';
};
export type ScaledYAxisProps = YAxisProps & {
  /** 'log' spaces equal ratios equally; a value at or below zero is then a gap, and `step`, `integer` and `maxTicks` do not apply. @default 'linear' */
  scale?: 'linear' | 'log';
};
export type ScaledY2AxisProps = ScaledYAxisProps & Aligned;
export type ScaledAxes = {
  /** Settings for the y axis. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
  yAxis?: false | ScaledYAxisProps;
  /** Settings for the right-hand axis of `y2`, which is drawn only with it. */
  y2Axis?: ScaledY2AxisProps;
};

/** A date, as a Date, in ms or as an ISO string, a number, or a category: whichever the x axis shows. */
export type XValue = number | string | Date;
/** How `barChart` writes each bar's value. */
export type BarText = {
  /** The text of a value, as an axis's `format`: a function of the value alone, or number-format options written in the `locale`, else in en-US; the axis's `format` when left out. */
  format?: ((value: number) => string) | Intl.NumberFormatOptions;
  /** `'cap'` writes each label beyond the end of its bar's error bar farther from zero; a row without both ends, or a chart without `errorBars`, writes at the bar's end. @default 'end' */
  at?: 'end' | 'cap';
  /** Turns each label so many degrees clockwise on the screen, from -90 to 90: a quarter turn stands on the bar's middle, any other angle starts at the bar's end, or cap, and runs away from it; one that would leave the chart is written inside its bar. Given, 0 included, every label is written at that angle, or none where two would meet; left out, they are all level, else, on upright bars, all turned -90, else none. The chart's edge and a rule's or a zone's text still leave a single label out. */
  rotate?: number;
  /** `'drop'`: of two labels that meet, the lower is left out, as on 0.17. Left out, labels that would meet are written all at one angle or not at all; the chart's edge and a rule's or a zone's text still leave a single label out. */
  overlap?: 'drop';
};
export type Rule = {
  /** Written beside the line, where it fits: a string, or `{ value, align, color }`, `align` its place along the line, by default the right end of a y rule and the top of an x rule. */
  text?: string | Omit<AnnotationText, 'verticalAlign'>;
  /** Dashes the line: `true` for `[6, 6]`, or lengths of dash and gap in CSS pixels, with round caps, so `[0, 6]` is dots. Solid when left out. */
  dash?: true | number[];
  /** The line's width in CSS pixels, a finite number above 0. @default 1 */
  width?: number;
  /** A CSS colour; the theme's text colour when left out. */
  color?: string;
} & (
  | {
      /** Where the line stands on the x axis; one not on it is not drawn. */
      x: XValue;
      y?: never;
      y2?: never;
    }
  | {
      /** Where the line lies on the y axis. */
      y: number;
      x?: never;
      y2?: never;
    }
  | {
      /** Where the line lies on the second y axis, the one of `y2`. */
      y2: number;
      x?: never;
      y?: never;
    }
);
export type Zone = {
  /** Written in the band, where it fits: a string, or `{ value, align, verticalAlign, color }`, at the top left by default; a band too thin for it has it beside, on the side with more room in the plot, or not at all. */
  text?: string | AnnotationText;
  /** Lines across the band in its colour, over its faint fill: `true` for 45°, 1 px wide and 6 px apart, or `{ angle, gap, width }`. */
  hatch?: ZoneOptions['hatch'];
  /** A CSS colour, drawn faint; the theme's muted colour when left out. */
  color?: string;
} & (
  | {
      /** The band's two edges on the x axis; two categories cover both in full. */
      x: readonly [XValue, XValue];
      y?: never;
      y2?: never;
    }
  | {
      /** The band's two edges on the y axis. */
      y: readonly [number, number];
      x?: never;
      y2?: never;
    }
  | {
      /** The band's two edges on the second y axis, the one of `y2`. */
      y2: readonly [number, number];
      x?: never;
      y?: never;
    }
);
/** A note on a chart whose axes take `X` and `Y`, with no second y axis. */
type NoteAt<X, Y> = Omit<NoteOptions, 'x' | 'y' | 'y2'> & {
  /** Where the point stands on the x axis: a number, a date or a category, whichever the axis shows; on lying bars and a histogram a number. One with no place on it, or outside the window, is not drawn. */
  x: X;
  /** Where the point stands on the y axis: a number; on lying bars a category or a date, as on a heatmap, and on a scatter with text on y a category. */
  y: Y;
  y2?: never;
  series?: never;
};
/**
 * Text at a point of the chart: centred on it, or beside it with `ring` or `leader`. `Y` is what its `y` can be: any
 * value on bars and scatters, `number` on lines, areas and combos.
 */
export type Note<Y extends XValue = XValue> =
  | NoteAt<XValue, Y>
  | (Omit<NoteAt<XValue, never>, 'y' | 'y2'> & {
      /** Where the point stands on the second y axis, the one of `y2`. */
      y2: number;
      y?: never;
    });
type OnSeries = Omit<NoteOptions, 'x' | 'y' | 'y2'> & {
  /** The id of the series whose drawn value the point stands at, as the legend and `hidden` use it: in a stack the end of its layer, or for free text on stacked areas its middle. Can be left out on a chart of one series. */
  series?: string;
  y2?: never;
};
/** A note at a row of a series, in place of a height. */
type SeriesNote = OnSeries & {
  /** The x of the row, as the data has it; a row missing, without a value or one of several there is not drawn, and the console says so once. */
  x: XValue;
  y?: never;
};
/** The same on lying bars, whose rows stand along y. */
type LyingNote = OnSeries & {
  /** The category or the date of the row, as the data has it; a row missing, without a value or one of several there is not drawn, and the console says so once. It is for bars with `horizontal`, and `x` for upright ones: the chart and the schema refuse the other of the two, the types take both. */
  y: XValue;
  x?: never;
};
type Brush = {
  /** The axes a drag marks out a range on. @default 'x' */
  axes?: BrushOptions['axes'];
};
export type Noted<N = Note> = {
  /**
   * Text on the plot, each `{ x, y, text }`, or with `y2` in place of `y` on a chart with a second y axis, or with
   * `series` on a line, area, bar or combo chart, at the value drawn there: centred on
   * its point, or beside it with a `ring` round the point, a `leader` to the text or both, `at` the side tried first. It
   * is white or dark by the fill under it unless `color` is given, and never widens an axis. One that has no room is left
   * out, or shown from its ring. A wrong note throws. Needs `swiftplot/notes` imported once in the app.
   */
  notes?: readonly N[];
};
export type Layers = {
  /** Lines across the plot over the data, each `{ x }`, `{ y }` or `{ y2 }` with an optional `text`, `dash`, `width` and `color`. A value axis with no `domain` widens for one off the data, up to twice its span; one further off is written at the edge. */
  rules?: readonly Rule[];
  /** Shaded bands under the data, each `{ x: [from, to] }`, `{ y: [from, to] }` or `{ y2: [from, to] }` with an optional `text`, `hatch` and `color`. */
  zones?: readonly Zone[];
  /** A drag marks out a range, on x unless `{ axes }` says otherwise; with `zoom`, its release shows the range. A finger holds still for half a second before it drags, as a quicker one scrolls the page. @default false */
  brush?: boolean | Brush;
  /** Called with the range brushed, in axis values, on release, and with null once a range left standing is cleared. */
  onBrush?: BrushOptions['onSelect'];
};
export type Overlays<N = Note> = Layers & Noted<N>;

export type Y2AxisProps = YAxisProps & Aligned;
export type SecondAxis = {
  /** Settings for the right-hand axis of `y2`, which is drawn only with it. */
  y2Axis?: Y2AxisProps;
};

/** One value per series: a list in order, repeated when shorter, or an object by series id, where an id no series has does nothing. */
export type PerSeries<T> = readonly T[] | Readonly<Record<string, T>>;

type TooltipBase = {
  /**
   * How far from the pointer, in CSS pixels, a mark answers the tooltip box, as `reach` takes it; the focus, `onHover`,
   * `onClick` and `sync` keep the chart's `reach`. Anything but a number from 0 up throws.
   */
  reach?: number;
  /**
   * The value of a mark with none at the pointer: a line's gap in mode `'x'`, where `null` leaves its row out, or writes
   * the ends alone on a row with both error bar ends the axis can draw; in mode
   * `'nearest'` a radar's spoke or an error bar's row with no value, where `null` writes an empty value. Anything but a string or
   * null throws. @default '–'
   */
  missing?: string | null;
};
/** The words an easy chart writes round an error bar's ends, and heads the table's columns of them with. */
export type TooltipInterval = {
  /** Between a value and the low end. @default ' (' */
  open?: string;
  /** Between the two ends. @default ' – ' */
  to?: string;
  /** After the high end. @default ')' */
  close?: string;
  /** The table's header of the low ends. @default 'low' */
  low?: string;
  /** The table's header of the high ends. @default 'high' */
  high?: string;
};
type Ended = {
  /**
   * The words round an error bar's ends in the box and the live region, `open`, `to` and `close`, and the headers of
   * the table's two columns of ends, `low` and `high`; one left out keeps its default. Anything but an object of these
   * strings throws.
   */
  interval?: TooltipInterval;
};
/** XTooltipProps on a chart with error bars, which also takes the words round their ends. */
export type XTooltipIntervalProps = XTooltipProps & Ended;
/** NearestTooltipProps on a chart with error bars, which also takes the words round their ends. */
export type NearestTooltipIntervalProps = NearestTooltipProps & Ended;
/** An easy chart's tooltip that reads every series at one row, by the pointer's x: what is given replaces the chart's own. */
export type XTooltipProps = TooltipBase & {
  /** Reads every series at the row nearest the pointer's x, or with `curve: 'step'` and no bars at the row whose step is under it, as the chart does without it. */
  mode?: 'x';
  /**
   * The first line, for the x read: a function, given on a band axis the index of the column and its category, or
   * `{ prefix }`, written before the title the chart writes.
   */
  title?: ((x: number, category?: string) => string) | { prefix: string };
  /** A series' value as text, after its label, for its y on the axis it is drawn against, in place of the axis' `valueFormat`; `null` leaves its row out of the box and the live region. */
  value?: (y: number, axis: 'y' | 'y2', label: string) => string | null;
  /** The x to read the series at, from the one at the pointer, both in the marks' space; also the row `sync` sends. Without it a line, an area and a combo read the row nearest the pointer, or with `curve: 'step'` and no bars the row whose step is under it; `x => x` reads at the pointer. */
  snap?: (x: number) => number;
  /** Rows put under the series', such as a total, given x as the title is and every series read there, its row shown or left out. Anything but a list adds none. */
  after?: (x: number, series: TooltipSeries[]) => { label: string; value: string }[];
};
/** An easy chart's tooltip that shows what is nearest the pointer: what is given replaces the chart's own. */
export type NearestTooltipProps = TooltipBase & {
  /** Shows what is nearest the pointer, as the chart does without it. */
  mode?: 'nearest';
  /**
   * The text, from the label of what is hit, its x and y, and its row: a string, or a title and rows. The live region
   * reads it; "View data" keeps the chart's own values.
   */
  text?: (label: string, x: number, y: number, row?: number) => string | TooltipText;
};

export type Base = {
  /** Bump after changing the data in place, so that it is converted again. */
  dataVersion?: number;
  /**
   * Series colours: one colour as text for every series, a list in order, or an object by series id, a slice's, a stage's or a radial bar's by its name,
   * where a series left out keeps its slot. A series' id is its field's name, also where `{ field, label }` gives it a label; with `series`, its value there; an accessor's is its label, else `y` and its place among y and y2, as `y1`, or the next free number when a field holds that name, as `y3` (a radar's is numbered instead, as `y2 (2)`); any other id already taken is numbered, as `v (2)`.
   * By default `--swiftplot-color-1` to `-8` where set, else `palette`, or `paletteDark` on the dark theme.
   */
  colors?: string | PerSeries<string>;
  /**
   * 'auto' follows the CSS `color-scheme` of the chart's element, then a `dark` or `light` marker on `<body>` or `<html>`
   * (a class, `data-theme` and the like), then the system when that `color-scheme` allows both light and dark, else light.
   * Except with a Theme object, `--swiftplot-text`, `-muted`, `-grid`, `-surface` and `-border` on the element replace those colours.
   * A change to those two elements' attributes is followed, and re-reads CSS variables, whatever the theme. @default 'auto'
   */
  theme?: 'auto' | 'light' | 'dark' | Theme;
  /** The hover tooltip, with each value in the format of its axis, else two decimals at most, or its options. @default true */
  tooltip?: boolean | NearestTooltipProps;
  /** Keyboard and screen-reader access: Tab focuses the plot, arrow keys step through the points, and a live region reads the tooltip's text. @default true */
  a11y?: boolean;
  /** A "View data" button, hidden until it has focus, that shows the chart's values as a table. @default false */
  table?: boolean;
  /**
   * The legend, which hides and shows series, or its options; shown with two or more series. Left out on a line or an
   * area chart, it gives way to the names that `text` writes at the right end, and on a funnel, radial bars and a pie with
   * `text: 'outside'` to those of the parts, where all have room; `true` or an object shows both. @default true
   */
  legend?: boolean | LegendOptions;
  /**
   * Animation, or its options: marks are revealed on the first paint and move or cross-fade when the data changes, and
   * the dim of a focus eases in and out. @default true
   */
  animate?: boolean | AnimateOptions;
  /**
   * The opacity of everything else while one series, or one part of a single series, is pointed at, eased to over 150 ms
   * under `animate`; `false` leaves it as it is. @default 0.3
   */
  dim?: number | false;
  /** Width in CSS pixels; the chart follows its container when it is left out. */
  width?: number;
  /** Height in CSS pixels; the chart follows its container when it is left out. */
  height?: number;
  /** CSS pixels around the plot area; a side left out is sized from the labels. */
  margin?: Options['margin'];
  /** What assistive technology reads for the chart; by default the axis labels and the series names. */
  description?: string;
  /**
   * The locale numbers and dates are written in, a language tag such as 'de-DE' or a list of them: ticks, tooltip
   * values, bin edges, shares and the ends of a colour strip, each to the precision it has without one, except the
   * edges listed in `bins`, which are rounded, and dates on ticks, in tooltips and as categories. A `format` you pass
   * is left as it is. Left out, ticks are written as `String` writes them, as are an x of numbers and the edges listed in
   * `bins`, to 15 digits, or in full from 1e15 and where those are too few for the edges, other numbers as in 'en-US', other bin edges without its commas, and dates with English month names on ticks and in the tooltip
   * title, live region and loupe of a line, area or combo chart, as 'Nov 6, 2026', and as YYYY-MM-DD elsewhere.
   */
  locale?: string | readonly string[];
  /** Text written in the middle of the frame while there is no data to draw, such as 'No data'. */
  empty?: string;
  /**
   * The font of the chart's text, `{ weight, size, style }`, and of each kind of text, `tick`, `axisTitle`,
   * `dataLabel`, `legend` and `annotation`, as `fonts()` takes it: a role's prop wins over
   * `--swiftplot-{role}-font-{weight,size,style}`, which wins over the chart-wide prop, then `--swiftplot-font-*`.
   * A role the chart has no text of is ignored.
   */
  font?: FontOptions;
  /** The series not drawn, by name; kept by the chart unless given. */
  hidden?: string[];
  /** Called with the hidden series once the legend has changed them; never for update(). */
  onHiddenChange?: Options['onHiddenChange'];
  /**
   * The series drawn on top at full strength, and the others at `dim`, by name, while the pointer and the legend
   * focus none: one they focus wins until they leave it; null for none. A list lights several: one that names no
   * series, `[]` too, dims every series, where an unknown id alone dims nothing. `{ ids, pin: true }` stays lit over
   * what the pointer and the legend focus, and the same ids without `pin` let go. Another shape throws, as `focused`
   * does on charts of a single mark (pie, funnel, radial bars, sankey, treemap, sunburst, heatmap, histogram, box plot,
   * candlestick).
   */
  focused?: string | readonly string[] | { ids: readonly string[]; pin?: boolean } | null;
  /** Rows the app has picked out: bars and dots outline them, while a line or an area redraws its series. */
  selected?: Options['selected'];
  /** Called for a click on the plot with what is within `reach` of it (20 px by default) or a dot it is inside, or null, and the values there, with `rows` where the tooltip reads by x. */
  onClick?: ClickReport;
  /** A pointer to show as if the user's were there, such as another chart's. */
  pointer?: Options['pointer'];
  /** Called as the user's pointer moves over the plot, and with null as it leaves; never for update(). */
  onPointerChange?: PointerReport;
  /** Called with the chart's geometry after the first paint and whenever it changes, for drawing your own nodes over the chart. */
  onLayout?: LayoutReport;
  /** Called with where the chart drew each row of the data, for a node of your own on a bar, once `import 'swiftplot/geometry'` is in the app: after the first paint and after each change that moves a box or what it stands for, never for a hover; with undefined once where the chart has no geometry any more, and never on a chart without axes. It comes after `onLayout`. */
  onGeometry?: GeometryReport;
  /** Called as the user's pointer moves over the plot, in CSS pixels with what is within `reach` of it (20 px by default) or a dot it is inside, and with null as it leaves. Where the tooltip reads by x, also with `tooltip: false`, the hover has `rows`: each series it reads there, as `onHover(cb, { mode: 'x' })` gives them. */
  onHover?: HoverReport;
  /**
   * How far from the pointer, in CSS pixels, a mark answers the tooltip, the focus, `onHover` and `onClick`;
   * `Infinity` for anywhere in the plot and nothing outside it, where any other reach goes no further than 20. A dot is
   * measured to its centre, a bar and a tick to their drawn edge, 0 inside, a line to its stroke; an error bar answers
   * within 4 px of its strokes at any reach. A tooltip that reads by x shows nothing where the x it reads is farther
   * than this from the pointer's, and the focus lights a line within this above or below the pointer. Left out: 20 px,
   * a tooltip by x reads at any distance, and the focus takes a line within 30 px. Anything but a number from 0 up
   * throws.
   */
  reach?: number;
  /**
   * Shares the pointer with the other charts given the same key: what the user's pointer, a tap or the keys show here,
   * they show at the row of the same x as the app sees it, ms on a time axis or a category's value, and a chart with
   * no such row shows nothing. Its own tooltip along x reads the row it sends. A string names a link shared by the
   * page; a link from `sync()` is shared by the charts given it, and takes `by`. `pointer` wins over what the link shows, and `onPointerChange` hears the user's own
   * pointer only. `{ key, view: true }` shares the window on x too, with the others given `view`: a zoom, pan, brush
   * or reset shows the same span of x on them, which call `onViewChange` as for their own, and one made later takes the
   * last span. One given a `view` is only told the span, which it shows once the app gives it back, as `v-model:view`
   * does. Only between x axes of one kind (dates, numbers, log) or categories of the same values in the same order;
   * another pair keeps its own window and warns once. A chart with no x axis (pie, funnel, radial bars, radar, sankey,
   * treemap, sunburst) throws, as do another shape and a `by` here, which goes on `sync()`. Needs `swiftplot/sync`
   * imported once in the app.
   */
  sync?: string | Link | { key: string | Link; view?: boolean };
};
/** The tooltip of the charts that read it by x. */
type ByX = {
  /** The hover tooltip, a row per series at the row nearest the pointer's x, or with `curve: 'step'` and no bars at the row whose step is under it, in the format of its axis, else two decimals at most, or its options. @default true */
  tooltip?: boolean | XTooltipProps;
};
/** The tooltip of a line chart, which reads it by x and writes its error bars' ends. */
type LineTip = {
  /** The hover tooltip, a row per series at the row nearest the pointer's x, or with `curve: 'step'` at the row whose step is under it, in the format of its axis, else two decimals at most, or its options. @default true */
  tooltip?: boolean | XTooltipIntervalProps;
};

/** The props of a chart of a single mark, which takes no `focused`. */
type Unfocused = Omit<Base, 'focused'>;
/** The props of a chart of a single mark with no x axis, which takes no `sync` either. */
type Unlinked = Omit<Unfocused, 'sync'>;
/** The props of a chart whose `colors` are not by id, and which takes no `focused`. */
type Uncoloured = Omit<Unfocused, 'colors'>;

type Name<T> = keyof T & string;
type OneOrMore<T> = T | readonly T[];
type NumberKey<R, N = number> = { [K in Name<R>]: NonNullable<R[K]> extends N ? K : never }[Name<R>];
type NumberColumn<C, N = number> = {
  [K in Name<C>]: C[K] extends ArrayLike<infer V> ? (NonNullable<V> extends N ? K : never) : never;
}[Name<C>];

export type Field<R> = Name<R> | Accessor<R>;
export type YField<R> = NumberKey<R> | Accessor<R>;
/** A series' field, or the field with the label the legend, the tooltip and the axis title show for it. */
export type Labelled<F> = F | { field: F; label: string };
/** A series of an xy chart: a field, or `{ field, label, hit }`, where `hit` sets the chart's own `hit` for this series alone. */
export type Entry<F> = F | { field: F; label: string; hit?: boolean };

/** The pairs tuple lets an array literal of pairs be inferred as tuples rather than as rows. */
export type Input = Data | readonly (readonly [unknown, unknown])[];

export type RowProps<R> = Axes &
  SecondAxis &
  Base & {
    /** Row objects; missing, null or empty draws an empty frame. */
    data?: readonly R[] | null;
    /** The x field, by name or as an accessor `(row, index) => value`; guessed when left out. */
    x?: Field<R>;
    /** The field or fields of numbers drawn, one series each, by name or accessor, or as `{ field, label }` to name the series; guessed when left out. */
    y?: OneOrMore<Entry<YField<R>>>;
    /** The field or fields of numbers drawn against a right-hand axis, one more series each, by name or accessor, or as `{ field, label }`; never guessed, and not with `series` or `errorBars`. */
    y2?: OneOrMore<Entry<YField<R>>>;
    /** For long data, the field whose distinct values each give a series. */
    series?: Field<R>;
  };
export type ColumnProps<C> = Axes &
  SecondAxis &
  Base & {
    /** An object of columns, arrays or typed arrays of one length; missing, null or empty draws an empty frame. */
    data?: C | null;
    /** The x column, by name; guessed when left out. */
    x?: Name<C>;
    /** The column or columns of numbers drawn, one series each, or as `{ field, label }` to name the series; guessed when left out. */
    y?: OneOrMore<Entry<NumberColumn<C>>>;
    /** The column or columns of numbers drawn against a right-hand axis, one more series each, or as `{ field, label }`; never guessed, and not with `series` or `errorBars`. */
    y2?: OneOrMore<Entry<NumberColumn<C>>>;
    /** For long data, the column whose distinct values each give a series. */
    series?: Name<C>;
  };
type Positional = { x?: never; y?: never; y2?: never; y2Axis?: never; series?: never };
export type NumberProps = Axes &
  Base &
  Positional & {
    /** Numbers drawn against their index as the series `value`; missing, null or empty draws an empty frame. */
    data?: ArrayLike<number | null | undefined> | null;
  };
export type PairProps = Axes &
  Base &
  Positional & {
    /** `[x, y]` pairs drawn as the series `y`; a row of any other length throws. */
    data?: readonly (readonly unknown[])[] | null;
  };
/** Before any data is given the fields cannot be checked. */
type LooseProps = Axes &
  SecondAxis &
  Base & {
    data?: null;
    x?: string;
    y?: OneOrMore<Entry<string>>;
    y2?: OneOrMore<Entry<string>>;
    series?: string;
  };

export type Props<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseProps
  : [D] extends [ArrayLike<number | null | undefined>]
    ? NumberProps
    : [D] extends [readonly (readonly unknown[])[]]
      ? PairProps
      : [D] extends [readonly (infer R)[]]
        ? RowProps<R>
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? ColumnProps<D>
          : LooseProps);

type Curve = {
  /** How the points are joined: straight, stepped or smooth, which never passes above or below the rows. @default 'smooth' */
  curve?: 'linear' | 'step' | 'smooth';
  /** Draws straight across a missing value instead of leaving a gap. @default false */
  join?: boolean;
};
type Dashed = {
  /** Dashes every line: `true` for `[6, 6]`, or lengths of dash and gap in CSS pixels, with round caps, so `[0, 6]` is dots. An empty list, a negative length or all 0 throws. */
  dash?: true | number[];
  /** A dash per line, as `colors` takes colours: a list in order, or an object by series id; a line left out takes `dash`. A series' id is its field's name, also where `{ field, label }` gives it a label; with `series`, its value there; an accessor's is its label, else `y` and its place among y and y2, as `y1`, or the next free number when a field holds that name, as `y3`; any other id already taken is numbered, as `v (2)`. */
  dashes?: PerSeries<number[]>;
  /** Draws every line solid where x is below this value, a date, number or category as a rule's `x` takes it, and dashed where it is above, in its dash or else `[6, 6]`. */
  dashFrom?: number | string | Date;
};
/** loupe()'s options on an easy chart, whose tooltip's text gives the mode. */
export type LoupeProps = Omit<LoupeOptions, 'mode'>;
export type Loupe = {
  /** A box beside the tooltip that draws the chart's own marks again, magnified round the point the tooltip reads, or its options. Needs `swiftplot/loupe` imported once in the app. @default false */
  loupe?: boolean | LoupeProps;
};
export type Crosshair = {
  /** A dashed line down the plot at the row the tooltip reads, and a dot on each line and area with a value there, with the tooltip or without it; `false` takes both away. @default true */
  crosshair?: boolean;
};
type Sparkline = {
  /** A small chart for a tile, such as 120 × 32 px: no axis, grid or legend, each axis fitted to the data, and the plot out to the edges, short of half the line's width; the tooltip and the keys stay. An axis, `grid`, `legend` or `margin` given is kept, with room for the axis' labels. `{ last: true }` also puts a dot on each series' last point with a value, which answers no pointer. @default false */
  sparkline?: boolean | { last?: boolean };
};
type Points = {
  /** A dot on each row with a value, in its series' colour: `true` for circles of radius 3, or `{ r, shape }`, the radius in CSS pixels and the glyph; on a combo, on its lines only. The dots answer no pointer and hide and dim with their series; a glyph other than a circle shows in the legend on an area, or on a line with no `dash`. An `r` that is not a number of 0 or more, or another `shape`, throws. @default false */
  points?: boolean | { r?: number; shape?: DotShape };
};
type EndPart = 'name' | 'value';
export type EndText = {
  /** What is written: `'name'`, `'value'` or a list of them, each once; `false` writes nothing. Left out, both. */
  show?: false | EndPart | readonly EndPart[];
  /** The text of a value, as an axis's `format`: a function of the value alone, or number-format options written in the `locale`, else in en-US; the `format` of the series' own axis when left out. */
  format?: ((value: number) => string) | Intl.NumberFormatOptions;
  at?: never;
};
export type InsideText = {
  /** What is written inside: the name alone. */
  show?: false | 'name' | readonly ['name'];
  /** Writes each name inside its layer, where that is thickest, at least 6 px from the left and right edge of the plot, and leaves out one with no room; the legend stays. Needs `stack`. */
  at: 'inside';
  format?: never;
};
type TextAtEnds<Inside = never> = {
  /**
   * Writes each series' name and last value to the right of the plot, at the height of its line's end or of the middle of
   * its layer's, moved apart where they would touch: `true` for both, `'name'`, `'value'`, a list of them, or `{ show, format }`.
   * Names stand in for the legend and do its work, lit on hover and hidden by a click, unless `legend` is `true` or an
   * object, which shows both; where they do not all fit, the legend stands instead. A series that ends before the others
   * has a thin line to its end; under a zoom the value is the last in view. An x axis of numbers without a `domain` then
   * ends at the last x of all series, hidden ones too, whatever its `fit`. `{ show: 'name', at: 'inside' }`, only on an
   * area chart with `stack`, writes each name inside its layer instead, and the legend and the x axis stay as without
   * `text`. Anything else throws. Needs `swiftplot/text` imported once in the app. @default false
   */
  text?: boolean | EndPart | readonly EndPart[] | EndText | Inside;
};
type LineWidth = {
  /** The width of each line in CSS pixels; 0 draws none, and keeps its `fill`, `points`, tooltip and `hit`. A dash's round caps reach half the width into each gap. A width that is negative, infinite or not a number throws. @default 2 */
  lineWidth?: number;
};
type Radius = {
  /** Rounds the value end of each bar by so many CSS pixels, at most half its width and its length; a stack rounds only its outer end on each side of zero, and an end the plot's edge cuts stays square, as do the bars when WebGL draws them (see the large-data guide). 0 leaves the bars square; a radius that is negative, infinite or not a number throws. @default 4 */
  radius?: number;
};
type MaxBarWidth = {
  /** The most a bar may be across in CSS pixels, its height when it lies: a wider one shrinks about the middle of its category, and bars side by side shrink together, so they stay touching, as do their error bars. A bar keeps a pixel; a width that is negative, infinite or not a number throws. */
  maxBarWidth?: number;
};
export type HoverColor = {
  /** A CSS colour for the bar under the pointer, or the one the keys chose, in place of its own; the same for every series, and in a stack for that member alone. The other bars dim as without it; on a combo, a line within 30 px of the pointer is lit in the bar's place. Anything but a string throws. */
  hoverColor?: string;
};
type Compare = {
  /** Draws the `days` before the newest `days` under them, as a series with the id `previous`: each earlier row moved forward by `days`, dashed and in the series' colour faded, unless `colors` names `previous`. The x axis shows the newest `days`; the tooltip snaps to the series' rows and adds the earlier row's date and the change in percent. Takes dates as x and one y, without `series`, `y2` or `cumulative`; `label` names it in the legend and the tooltip, else "Previous". */
  compare?: { days: number; label?: string };
};
type PointerHit = {
  /** Whether the series answer the pointer: `false` leaves them out of the hit `onHover`, `onClick`, the cursor and a nearest tooltip get, and they take no `hoverColor`, and no focus from the pointer, while a tooltip that reads by x, the legend, the table and the keys still give their rows. A series given as `{ field, label, hit }` takes its own; with `series` the chart's alone applies. A line answers within `reach` of the pointer, a step's being the row whose level it holds there and another line's the nearer end of the segment; within 20 px it answers ahead of a bar or another filled shape the pointer is inside. Anything but true or false throws. @default true */
  hit?: boolean;
};
export type ErrorBars<F> = {
  /** The field of numbers each error bar starts at, as a value on the y axis and not a distance from y; a row without it has no bar. */
  low: F;
  /** The field of numbers each error bar ends at, as a value on the y axis. */
  high: F;
  /** Half the length of the line across each end, in CSS pixels; 0 leaves the bare bar. Anything but a finite number from 0 up throws. @default 4 */
  cap?: number;
  /** The width of the lines in CSS pixels. Anything but a finite number above 0 throws. @default 1 */
  width?: number;
  /** A CSS colour for the lines, its alpha multiplied by the series' own; left out, the theme's text colour on bars and the series' colour elsewhere. Anything but a string throws. */
  color?: string;
};
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
type Whole = Digit | `${Digit}${Digit}`;
type Percent = `${Whole | 100}${'' | `.${string}`}%`;
export type BarErrorBars<F> = Omit<ErrorBars<F>, 'cap'> & {
  /** Half the length of the line across each end, in CSS pixels, or the whole line as a share of its bar's width as drawn, from `'0%'` to `'100%'` in digits with an optional point and decimals, as `'50%'` or `'12.5%'`; 0 leaves the bare bar. Anything else throws, and what follows the point is checked only then, not by the type. @default 4 */
  cap?: number | Percent;
};
export type ErrorBarsOn<F> = ErrorBars<F> & {
  /** The axis low and high are values on, the bars running along it. @default 'x' with a text y, else 'y' */
  axis?: 'x' | 'y';
};
/** One field of numbers as `y` takes it, without a label. */
type SeriesField<D> = NonNullable<Exclude<Props<D>['y'], readonly unknown[] | { label: string }>>;
export type LineProps<D> = {
  /** Row objects, an object of columns, numbers or pairs; missing, null or empty draws an empty frame. */
  data?: D | null;
} & Omit<Props<D>, 'tooltip'> &
  LineTip &
  Following &
  ScaledAxes &
  Overlays<Note<number> | SeriesNote> &
  Crosshair &
  Loupe &
  Curve &
  Dashed &
  PointerHit &
  LineWidth &
  Points &
  TextAtEnds &
  Sparkline &
  Compare & {
    /** Shades the area under each line down to the bottom of the plot: `true` for a faint fade of its colour, or a gradient. Left out, a chart of one series has the fade, unless it has `compare`, `y2` or `lineWidth: 0`; `false` removes it. @default one series */
    fill?: boolean | Gradient;
    /** Draws each series as its running total in x order, a missing value adding zero, and takes no errorBars; the tooltip gives the total and then the row's own value. @default false */
    cumulative?: boolean;
    /**
     * An upright bar from low to high at each x, under the line and in its colour; takes one y, with series or without.
     * The tooltip snaps to the rows and writes the ends after the value, a row with no value as a gap with its ends.
     */
    errorBars?: ErrorBars<SeriesField<D>>;
  };
export type AreaProps<D> = {
  /** Row objects, an object of columns, numbers or pairs; missing, null or empty draws an empty frame. */
  data?: D | null;
} & Omit<Props<D>, 'tooltip'> &
  ByX &
  Following &
  Overlays<Note<number> | SeriesNote> &
  Crosshair &
  Loupe &
  Curve &
  PointerHit &
  Points &
  TextAtEnds<InsideText> &
  Sparkline & {
    /** Stacks the series of each y axis, a missing value counting as zero; unstacked areas overlap, see-through under their edges. @default false */
    stack?: boolean;
    /** Draws each series as its running total in x order, a missing value adding zero, before stack lays them on each other; the tooltip gives the total and then the row's own value. @default false */
    cumulative?: boolean;
  };
type GroupField<D> =
  | Exclude<NonNullable<Props<D>['series']>, (...args: never[]) => unknown>
  | Readonly<Record<string, string>>;
/** The tooltip of upright bars, which read their column by x unless asked for the bar nearest. */
type BarTip = {
  /**
   * The hover tooltip, a title and a row per series for the column at the pointer, the bar the pointer is inside in
   * bold, or its options; `mode: 'nearest'`, or a `text` given without a mode, shows the bar nearest the pointer instead.
   * With `horizontal` only what is nearest: `mode: 'x'`, `title`, `value`, `snap` and `after` throw there. @default true
   */
  tooltip?:
    | boolean
    | (XTooltipIntervalProps & { text?: never })
    | (NearestTooltipIntervalProps & { title?: never; value?: never; snap?: never; after?: never });
};
/** Props<D> without its tooltip, left out in each branch: an Omit of Props<D> whole makes a union of easy charts too costly to call. */
type Untipped<D> = { data?: D | null } & (0 extends 1 & D
  ? Omit<LooseProps, 'tooltip'>
  : [D] extends [ArrayLike<number | null | undefined>]
    ? Omit<NumberProps, 'tooltip'>
    : [D] extends [readonly (readonly unknown[])[]]
      ? Omit<PairProps, 'tooltip'>
      : [D] extends [readonly (infer R)[]]
        ? Omit<RowProps<R>, 'tooltip'>
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? Omit<ColumnProps<D>, 'tooltip'>
          : Omit<LooseProps, 'tooltip'>);
export type BarProps<D> = Untipped<D> &
  BarTip &
  Overlays<Note | SeriesNote | LyingNote> &
  Loupe &
  HoverColor &
  PointerHit &
  MaxBarWidth &
  Radius & {
    /** Stacks the series, not with `y2`; unstacked bars stand side by side. @default false */
    stack?: boolean;
    /** Stands stacks side by side, one per group in each category: an object from series id to group name, or with `series` the name of the field that gives each series its group. A series in no group stacks alone. Needs `stack`; not with `errorBars` or `y2`, and with `color` each bar keeps its row's colour. */
    group?: GroupField<D>;
    /** Writes each bar's value over it in its axis's `format`, else in the `locale`; a stack gets one, the net sum of its shown series. A function makes the text from the value and the row's index in `data`, `undefined` for a stack or a cumulative bar with no row, and an empty string writes none. An object writes the label as `true` does, with what it gives; any other key throws, number-format options among them, which go under `format`. @default false */
    text?: boolean | ((value: number, source: number | undefined) => string) | BarText;
    /** Draws each series as its running total in the order of its categories, a missing value adding zero, before stack lays them on each other, and takes no errorBars; the tooltip gives the total and then the row's own value. @default false */
    cumulative?: boolean;
    /** An upright bar from low to high over each bar, in the text colour, or a lying one with `horizontal`; takes one y, and no stacked series. The tooltip and the keys write a bar's ends after its value, as `7 (5 – 8)` in the value axis' format, and the table gives them low and high columns of their own. */
    errorBars?: BarErrorBars<SeriesField<D>>;
    /** Each bar's own colour, in place of its series': the name of a field of CSS colours, or `(row, index) => string`; a row without one keeps the series' colour. Goes with `series`, `stack`, `group` and several y, though not several y stacked, and a series' legend swatch is the colour more than half of its bars show, else an empty square. */
    color?: ColorField<D>;
    /** Lays the bars down: the categories of x run down the left, the first at the top, and the values of y along the bottom. `xAxis` then styles the values and `yAxis` the categories; rules and zones take a number as `x`, zoom and brush act on y, where category i sits at i counting from the top, or from the bottom with `yAxis.reverse`, and up and down arrows step the categories the way they point. Not with `y2`. @default false */
    horizontal?: boolean;
    /** Settings for the x axis; which apply depends on whether x is numbers, dates or text. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?: false | XAxisProps;
    /** Settings for the y axis. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | (YAxisProps & Reversed);
  };
/** A field of CSS colours, or an accessor given the row and its index in `data` that returns one. */
type ColorField<D> = 0 extends 1 & D
  ? string
  : [D] extends [ArrayLike<number | null | undefined>]
    ? never
    : [D] extends [readonly (readonly unknown[])[]]
      ? never
      : [D] extends [readonly (infer R)[]]
        ? NumberKey<R, string> | ((row: R, index: number) => string | null | undefined)
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? NumberColumn<D, string>
          : string;
type NotNumbersOrText<D> = [D] extends [readonly (infer R)[]]
  ? Exclude<Name<R>, NumberKey<R, number | string>>
  : [D] extends [Record<string, ArrayLike<unknown>>]
    ? Exclude<Name<D>, NumberColumn<D, number | string>>
    : never;
export type ScatterProps<D> = {
  /** Row objects, an object of columns, numbers or pairs; missing, null or empty draws an empty frame. */
  data?: D | null;
} & Omit<Props<D>, 'y' | 'tooltip'> &
  Following &
  ScaledAxes &
  Overlays &
  Loupe &
  PointerHit & {
    /** The hover tooltip, with each value in the format of its axis, else two decimals at most, or its options. @default true */
    tooltip?: boolean | NearestTooltipIntervalProps;
    /** The one y field, of numbers, or of text for a band per category in order of first appearance, the first at the top, by name or, on rows, an accessor, or as `{ field, label }`; the next number field when left out. A text y takes only `label`, `reverse` and `tickPadding` from `yAxis`. */
    y?: Entry<NonNullable<Exclude<Props<D>['x'], NotNumbersOrText<D>>>>;
    /** The glyph of every dot, `'dot'` being the circle; a tick is an upright line that answers the tooltip and clicks within `reach` of its drawn stroke but no selection, and takes no `ring`, no `shapes` and no field of `r`. @default 'dot' */
    shape?: 'dot' | 'tick' | DotShape;
    /** The width of each tick in CSS pixels, with `shape: 'tick'` only; a given width reaches half itself past the plot's edge, where a tick without one is cut in half. @default 1 */
    tickWidth?: number;
    /** A glyph per series, as `colors` takes colours: a list in order, or an object by series id; a series left out takes `shape`. A series' id is its field's name, also where `{ field, label }` gives it a label; with `series`, its value there; an accessor's is its label, else `y` and its place among y and y2, as `y1`, or the next free number when a field holds that name, as `y3`; any other id already taken is numbered, as `v (2)`. */
    shapes?: PerSeries<DotShape>;
    /** The dot radius in CSS pixels, or a field of radii, where a row with a missing r is dropped; how far a tick reaches above and below its point. @default 4 */
    r?: number | SeriesField<D>;
    /** The dots' opacity, from 0 to 1. @default 1 */
    alpha?: number;
    /** Draws each dot as a ring of its colour this many CSS pixels wide; filled when left out. */
    ring?: number;
    /** A bar from low to high at each dot, under the dots and in their colour: upright, or lying down with `axis: 'x'` or a text y, where low and high are values on the x axis and x is numbers; takes one y, with series or without. The tooltip and the keys write a dot's ends after the value they belong to, as `7 (5 – 8)` in that axis' format, and the table gives them low and high columns of their own; lying, each dot has a table row of its own. */
    errorBars?: ErrorBarsOn<SeriesField<D>>;
    /** Settings for the y axis. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | (ScaledYAxisProps & Reversed);
  };

export type PartRowProps<R> = Unlinked & {
  /** Row objects, one part each; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field that names each part, by name or as an accessor `(row, index) => value`; the first text field that `color` does not name when left out. */
  label?: Field<R>;
  /** The field of numbers the parts stand for, by name or accessor; the only number field when left out. */
  value?: YField<R>;
};
export type PartColumnProps<C> = Unlinked & {
  /** An object of columns, arrays or typed arrays of one length, a part per index; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column that names each part; the first text column that `color` does not name when left out. */
  label?: Name<C>;
  /** The column of numbers the parts stand for; the only number column when left out. */
  value?: NumberColumn<C>;
};
type PositionalPart = { label?: never; value?: never };
export type PartNumberProps = Unlinked &
  PositionalPart & {
    /** Numbers, one unnamed part each; missing, null or empty draws an empty frame. */
    data?: ArrayLike<number | null | undefined> | null;
  };
export type PartPairProps = Unlinked &
  PositionalPart & {
    /** `[label, value]` pairs, one part each; a row of any other length throws. */
    data?: readonly (readonly unknown[])[] | null;
  };
type LoosePartProps = Unlinked & { data?: null; label?: string; value?: string };

type PartColor<D> = {
  /** Each part's own colour: the name of a field of CSS colours, or `(row, index) => string`; a part without one takes its colour from `colors`. The legend and the tooltip follow it. */
  color?: ColorField<D>;
};
export type PartProps<D> = { data?: D | null } & PartColor<D> &
  (0 extends 1 & D
    ? LoosePartProps
    : [D] extends [ArrayLike<number | null | undefined>]
      ? PartNumberProps
      : [D] extends [readonly (readonly unknown[])[]]
        ? PartPairProps
        : [D] extends [readonly (infer R)[]]
          ? PartRowProps<R>
          : [D] extends [Record<string, ArrayLike<unknown>>]
            ? PartColumnProps<D>
            : LoosePartProps);

export type PieProps<D> = PartProps<D> & {
  /** The hole's share of the radius, from 0 to 1; above 0 the pie is a donut. @default 0 */
  inner?: number;
  /** Writes each slice's share on it, and outside it at the end of a leader line where it has no room; `'outside'` writes each slice's name outside it, its share staying on it where there is room. The circle gives up the room the labels outside take. @default true */
  text?: boolean | 'outside';
  /** Each slice starts at this opacity, from 0 to 1, and reaches its full colour at its end; solid when left out. */
  sweep?: number;
  /**
   * Text in the middle of the donut, a value over a caption in the theme's muted colour, or a function
   * of the total of the positive values that returns either; a caption alone stands under that total. A share it
   * would cover is dropped; with `inner` 0 it is drawn over the slices, though one with a caption needs a hole tall enough for both lines.
   */
  center?: string | Center | ((total: number) => string | Center);
  /** Outlines each slice in this CSS colour; a slice coloured `'none'` in `colors` is then an outline alone. */
  stroke?: string;
  /** The width of the outline in CSS pixels. @default 1 */
  strokeWidth?: number;
};
export type FunnelProps<D> = PartProps<D> & {
  /** Writes each stage's name and its share of the first stage. @default true */
  text?: boolean;
  /** One blend over the whole funnel in place of a colour per stage, `color` too, which then colours the legend and the tooltip alone. */
  fill?: Gradient;
};
export type RadialBarProps<D> = PartProps<D> & {
  /** What three quarters of a turn stand for, capping larger values; the largest rounded up when left out. */
  max?: number;
  /** Each bar starts at this opacity, from 0 to 1, and reaches its full colour at its end; solid when left out. */
  sweep?: number;
  /** The share of the radius left empty in the middle. @default 0.3 */
  inner?: number;
};

export type RadarRowProps<R> = Omit<Base, 'sync'> & {
  /** Row objects, one spoke each; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field that names each spoke, by name or as an accessor `(row, index) => value`; the first text field when left out. */
  x?: Field<R>;
  /** The field or fields of numbers drawn, one shape each, by name or accessor, or as `{ field, label }` to name the shape; every number field left when left out. */
  y?: OneOrMore<Labelled<YField<R>>>;
};
export type RadarColumnProps<C> = Omit<Base, 'sync'> & {
  /** An object of columns, arrays or typed arrays of one length, a spoke per index; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column that names each spoke; the first text column when left out. */
  x?: Name<C>;
  /** The column or columns of numbers drawn, one shape each, or as `{ field, label }` to name the shape; every number column left when left out. */
  y?: OneOrMore<Labelled<NumberColumn<C>>>;
};
type PositionalRadar = { x?: never; y?: never };
export type RadarNumberProps = Omit<Base, 'sync'> &
  PositionalRadar & {
    /** Numbers, one unnamed spoke each, drawn as the shape `value`; missing, null or empty draws an empty frame. */
    data?: ArrayLike<number | null | undefined> | null;
  };
export type RadarPairProps = Omit<Base, 'sync'> &
  PositionalRadar & {
    /** `[name, value]` pairs, one spoke each, drawn as the shape `y`; a row of any other length throws. */
    data?: readonly (readonly unknown[])[] | null;
  };
type LooseRadarProps = Omit<Base, 'sync'> & { data?: null; x?: string; y?: OneOrMore<Labelled<string>> };

export type RadarProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseRadarProps
  : [D] extends [ArrayLike<number | null | undefined>]
    ? RadarNumberProps
    : [D] extends [readonly (readonly unknown[])[]]
      ? RadarPairProps
      : [D] extends [readonly (infer R)[]]
        ? RadarRowProps<R>
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? RadarColumnProps<D>
          : LooseRadarProps) & {
    /** What the rim stands for, capping larger values; the largest rounded up to a whole step when left out. */
    max?: number;
    /** The opacity of each shape's filling, from 0 to 1; 0 leaves only the outline. @default 0.15 */
    fill?: number;
  };

type HeatmapBase = Uncoloured & Loupe;
export type HeatmapRowProps<R> = HeatmapBase & {
  /** Row objects, one cell each, a later row for the same cell winning; a grid over 10,000,000 cells throws; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field whose distinct values are the columns, text in order of first appearance, numbers and dates ascending, by name or as an accessor `(row, index) => value`; the first field of text or dates left when left out. */
  x?: Field<R>;
  /** The field whose distinct values are the rows of the grid, text from the top down in order of first appearance, numbers and dates ascending from the bottom up, by name or accessor; the next field of text or dates when left out. */
  y?: Field<R>;
  /** The field of numbers the cells are coloured by, by name or accessor; the only number field left when left out. */
  value?: YField<R>;
};
export type HeatmapColumnProps<C> = HeatmapBase & {
  /** An object of columns, arrays or typed arrays of one length, a cell per index, a later one for the same cell winning; a grid over 10,000,000 cells throws; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column whose distinct values are the columns of the grid, text in order of first appearance, numbers and dates ascending; the first column of text or dates left when left out. */
  x?: Name<C>;
  /** The column whose distinct values are the rows of the grid, text from the top down in order of first appearance, numbers and dates ascending from the bottom up; the next column of text or dates when left out. */
  y?: Name<C>;
  /** The column of numbers the cells are coloured by; the only number column left when left out. */
  value?: NumberColumn<C>;
};
type LooseHeatmapProps = HeatmapBase & {
  data?: readonly never[] | null;
  x?: string;
  y?: string;
  value?: string;
};

export type HeatmapProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseHeatmapProps
  : [D] extends [ArrayLike<number | null | undefined> | readonly (readonly unknown[])[]]
    ? LooseHeatmapProps
    : [D] extends [readonly (infer R)[]]
      ? HeatmapRowProps<R>
      : [D] extends [Record<string, ArrayLike<unknown>>]
        ? HeatmapColumnProps<D>
        : LooseHeatmapProps) &
  Gridded &
  Noted<NoteAt<XValue, XValue>> & {
    /** The colours the values run through, over the values drawn. Left out, from near the surface through the first series colour (`--swiftplot-color-1` where set) to a deep step of it: darker on a light surface, lighter on a dark one. */
    color?: ColorScale;
    /** Not used: the cells take their colours from `color`. */
    colors?: string | readonly string[];
    /** The strip of colours with the lowest and the highest value, or the legend's options. @default true */
    legend?: boolean | LegendOptions;
    /** The x axis, which names every column. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?: false | TurnedAxisProps;
    /** The y axis, which names every row of the grid. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | (AxisProps & Reversed);
  };

type HistogramBase = Omit<Axes, 'xAxis' | 'view'> &
  Noted<NoteAt<number, number>> &
  Uncoloured &
  Loupe & {
    /** The part of each axis shown, in its values; kept by the chart unless given. */
    view?: Options['view'];
    /** Settings for the x axis of the values counted. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?:
      | false
      | (Omit<XAxisProps, 'utc' | 'timeZone' | 'unit' | 'every' | 'domain'> & {
          /** 'nice' widens the extent to whole steps, 'data' keeps it exact; `[0, 'nice']` fixes one end and fits the other. @default 'nice' */
          domain?: Axis['domain'];
        });
  };
export type HistogramRowProps<R> = HistogramBase & {
  /** Row objects; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field of numbers counted, by name or as an accessor `(row, index) => value`; the only number field when left out. */
  x?: YField<R>;
};
export type HistogramColumnProps<C> = HistogramBase & {
  /** An object of columns, arrays or typed arrays of one length; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column of numbers counted; the only number column when left out. */
  x?: NumberColumn<C>;
};
export type HistogramNumberProps = HistogramBase & {
  /** Numbers to count; missing, null or empty draws an empty frame. */
  data?: ArrayLike<number | null | undefined> | null;
  /** Not used: the numbers are the values counted. */
  x?: never;
};
type LooseHistogramProps = HistogramBase & { data?: readonly never[] | null; x?: string };

export type HistogramProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseHistogramProps
  : [D] extends [ArrayLike<number | null | undefined>]
    ? HistogramNumberProps
    : [D] extends [readonly (readonly unknown[])[]]
      ? LooseHistogramProps
      : [D] extends [readonly (infer R)[]]
        ? HistogramRowProps<R>
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? HistogramColumnProps<D>
          : LooseHistogramProps) & {
    /** How many equal bins span the values, at most 1,000,000, or the bin edges in ascending order, written in full in the tooltip, live region and table where no `locale` is given. Left out, at most 50 bins with round edges, such as multiples of 5 or 0.2, as wide as the spread and the number of values ask for, and at least 1 wide on whole numbers. */
    bins?: number | Col;
    /** Each bar holds every value up to its bin's upper edge: `true` for the count, `'share'` for the share of all values counted, from 0 to 1. @default false */
    cumulative?: boolean | 'share';
    /** The bars' colour, as text or as the first of a list. */
    colors?: string | readonly string[];
    /** The y axis of the counts, named `count`, `cumulative count` or `cumulative share` in the description and table unless given a label. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | YAxisProps;
  };

type BoxPlotBase = Noted<NoteAt<XValue, number>> &
  Uncoloured &
  Gridded &
  Loupe & {
    /** What the boxes are filled with: a colour, drawn faint, or a blend down each box; faint in the boxes' colour when left out. */
    fill?: Paint;
    /** The boxes' colour, as text or as the first of a list. */
    colors?: string | readonly string[];
    /** The x axis, which names every box. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?: false | TurnedAxisProps;
    /** Settings for the y axis. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | YAxisProps;
  };
export type BoxPlotRowProps<R> = BoxPlotBase & {
  /** Row objects, one value each; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field whose distinct values each give a box, in order of first appearance, by name or as an accessor `(row, index) => value`; the only text field when left out, where its values repeat; one box with no text field, or null. */
  x?: Field<R> | null;
  /** The field of numbers the boxes sum up, by name or accessor; the only number field when left out. */
  y?: YField<R>;
};
export type BoxPlotColumnProps<C> = BoxPlotBase & {
  /** An object of columns, arrays or typed arrays of one length; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column whose distinct values each give a box, in order of first appearance; the only text column when left out, where its values repeat; one box with no text column, or null. */
  x?: Name<C> | null;
  /** The column of numbers the boxes sum up; the only number column when left out. */
  y?: NumberColumn<C>;
};
type PositionalBoxPlot = { x?: never; y?: never };
export type BoxPlotNumberProps = BoxPlotBase &
  PositionalBoxPlot & {
    /** Numbers, drawn as one box; missing, null or empty draws an empty frame. */
    data?: ArrayLike<number | null | undefined> | null;
  };
export type BoxPlotPairProps = BoxPlotBase &
  PositionalBoxPlot & {
    /** `[group, value]` pairs; a row of any other length throws. */
    data?: readonly (readonly unknown[])[] | null;
  };
type LooseBoxPlotProps = BoxPlotBase & { data?: null; x?: string | null; y?: string };

export type BoxPlotProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseBoxPlotProps
  : [D] extends [ArrayLike<number | null | undefined>]
    ? BoxPlotNumberProps
    : [D] extends [readonly (readonly unknown[])[]]
      ? BoxPlotPairProps
      : [D] extends [readonly (infer R)[]]
        ? BoxPlotRowProps<R>
        : [D] extends [Record<string, ArrayLike<unknown>>]
          ? BoxPlotColumnProps<D>
          : LooseBoxPlotProps);

type CandlestickBase = Axes &
  Following &
  Noted<NoteAt<XValue, number>> &
  Uncoloured &
  Loupe & {
    /** The colour of a candle whose close is not below its open. Left out, the first of `colors`, else `--swiftplot-color-up` where set, else `#0891b2`, on the dark theme too. */
    up?: string;
    /** The colour of a candle whose close is below its open. Left out, the second of `colors`, else `--swiftplot-color-down` where set, else `#d9480f`, on the dark theme too. */
    down?: string;
    /** The colour of the candles that rise, as text, or a list of it and the colour of those that fall, where `up` or `down` is left out. Candles take no colour of the palette. */
    colors?: string | readonly string[];
    /** The x axis: dates, a category per candle for text, or a scale of numbers. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?: false | XAxisProps;
  };
export type CandlestickRowProps<R> = CandlestickBase & {
  /** Row objects, one candle each; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** Where each candle stands, by name or as an accessor `(row, index) => value`; the first field of dates, else of text, when left out. */
  x?: Field<R>;
  /** The field of prices each candle opens at, by name or accessor; the one called open, in any case, when left out. */
  open?: YField<R>;
  /** The field of highest prices, by name or accessor; the one called high, in any case, when left out. */
  high?: YField<R>;
  /** The field of lowest prices, by name or accessor; the one called low, in any case, when left out. */
  low?: YField<R>;
  /** The field of prices each candle closes at, by name or accessor; the one called close, in any case, when left out. */
  close?: YField<R>;
};
export type CandlestickColumnProps<C> = CandlestickBase & {
  /** An object of columns, arrays or typed arrays of one length, a candle per index; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column of where each candle stands; the first column of dates, else of text, when left out. */
  x?: Name<C>;
  /** The column of prices each candle opens at; the one called open, in any case, when left out. */
  open?: NumberColumn<C>;
  /** The column of highest prices; the one called high, in any case, when left out. */
  high?: NumberColumn<C>;
  /** The column of lowest prices; the one called low, in any case, when left out. */
  low?: NumberColumn<C>;
  /** The column of prices each candle closes at; the one called close, in any case, when left out. */
  close?: NumberColumn<C>;
};
type LooseCandlestickProps = CandlestickBase & {
  data?: readonly never[] | null;
  x?: string;
  open?: string;
  high?: string;
  low?: string;
  close?: string;
};

export type CandlestickProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseCandlestickProps
  : [D] extends [ArrayLike<number | null | undefined> | readonly (readonly unknown[])[]]
    ? LooseCandlestickProps
    : [D] extends [readonly (infer R)[]]
      ? CandlestickRowProps<R>
      : [D] extends [Record<string, ArrayLike<unknown>>]
        ? CandlestickColumnProps<D>
        : LooseCandlestickProps);

type ComboBase = Axes &
  Following &
  ScaledAxes &
  Overlays<Note<number> | SeriesNote> &
  Omit<Base, 'tooltip'> &
  ByX &
  Crosshair &
  Loupe &
  Curve &
  Dashed &
  HoverColor &
  PointerHit &
  LineWidth &
  MaxBarWidth &
  Points &
  Radius & {
    /** Series colours: one colour as text for every series, a list in the order `lines`, `bars`, `y2Lines`, `y2Bars`, or an object by series id; by default `--swiftplot-color-1` to `-8` where set, else `palette`, or `paletteDark` on the dark theme. `dash`, `dashes` and `dashFrom` apply to the lines, `dashes` in that order too. */
    colors?: string | PerSeries<string>;
    /** Stacks the bars, not with both `bars` and `y2Bars`; unstacked bars stand side by side. @default false */
    stack?: boolean;
    /** Stands stacks of bars side by side, one per group at each x: an object from series id to group name. A series in no group stacks alone. Needs `stack`; not with `y2Bars`. */
    group?: Readonly<Record<string, string>>;
    /** Draws each series as its running total in x order, or in the order of the categories for a text x, a missing value adding zero, before stack lays the bars on each other; the tooltip gives the total and then the row's own value. @default false */
    cumulative?: boolean;
    /** Settings for the x axis: a category per row for text, else a scale of dates or numbers, on which the bars of one x take 0.6 of the smallest gap. `false` hides it: no ticks, tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, short of one line's height at the bottom, unless `margin` sets that side. */
    xAxis?: false | XAxisProps;
    /** Settings for the y axis; a log scale is for lines alone. `false` hides it: no tick text, title or grid lines, and the same domain as when it is shown; the plot grows into the room its tick text and title took, unless `margin` sets that side. */
    yAxis?: false | ScaledYAxisProps;
    /** Settings for the right-hand axis of `y2Lines` and `y2Bars`, drawn only with one of them; a log scale is for lines alone. */
    y2Axis?: ScaledY2AxisProps;
  };
export type ComboRowProps<R> = ComboBase & {
  /** Row objects; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The x field, by name or as an accessor `(row, index) => value`; the first field of dates, else of text, else of numbers left, else the row index, when left out. */
  x?: Field<R>;
  /** The field or fields of numbers drawn as lines, by name or accessor, or as `{ field, label }` to name the series. */
  lines?: OneOrMore<Entry<YField<R>>>;
  /** The field or fields of numbers drawn as bars, by name or accessor, or as `{ field, label }` to name the series. */
  bars?: OneOrMore<Entry<YField<R>>>;
  /** The field or fields of numbers drawn as lines against a right-hand axis, by name or accessor, or as `{ field, label }` to name the series. */
  y2Lines?: OneOrMore<Entry<YField<R>>>;
  /** The field or fields of numbers drawn as bars against a right-hand axis, by name or accessor, or as `{ field, label }` to name the series. */
  y2Bars?: OneOrMore<Entry<YField<R>>>;
};
export type ComboColumnProps<C> = ComboBase & {
  /** An object of columns, arrays or typed arrays of one length; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The x column; the first column of dates, else of text, else of numbers left, else the row index, when left out. */
  x?: Name<C>;
  /** The column or columns of numbers drawn as lines, or as `{ field, label }` to name the series. */
  lines?: OneOrMore<Entry<NumberColumn<C>>>;
  /** The column or columns of numbers drawn as bars, or as `{ field, label }` to name the series. */
  bars?: OneOrMore<Entry<NumberColumn<C>>>;
  /** The column or columns of numbers drawn as lines against a right-hand axis, or as `{ field, label }` to name the series. */
  y2Lines?: OneOrMore<Entry<NumberColumn<C>>>;
  /** The column or columns of numbers drawn as bars against a right-hand axis, or as `{ field, label }` to name the series. */
  y2Bars?: OneOrMore<Entry<NumberColumn<C>>>;
};
type LooseComboProps = ComboBase & {
  data?: readonly never[] | null;
  x?: string;
  lines?: OneOrMore<Entry<string>>;
  bars?: OneOrMore<Entry<string>>;
  y2Lines?: OneOrMore<Entry<string>>;
  y2Bars?: OneOrMore<Entry<string>>;
};

export type ComboProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseComboProps
  : [D] extends [ArrayLike<number | null | undefined> | readonly (readonly unknown[])[]]
    ? LooseComboProps
    : [D] extends [readonly (infer R)[]]
      ? ComboRowProps<R>
      : [D] extends [Record<string, ArrayLike<unknown>>]
        ? ComboColumnProps<D>
        : LooseComboProps);

type SankeyBase = Unlinked & {
  /** The nodes' colours: one colour as text for every node, a list in the order the links first name them, repeated when there are fewer, or an object by node name, where a node left out keeps its slot. */
  colors?: string | PerSeries<string>;
  /** Each ribbon runs from the colour of the node it leaves into the colour of the one it reaches. @default false */
  blend?: boolean;
  /**
   * Writes beside each node its name (`true` or `'name'`), its total in the `locale` (`'value'`), its share as a percent
   * (`'share'`), or what a function of `{ name, value, share }` returns. A share is the node's total over the total of
   * the first column, the nodes no link reaches, 1 for the whole; with a first column of 0 it is undefined, and `'share'`
   * writes nothing.
   * @default true
   */
  text?:
    | boolean
    | 'name'
    | 'value'
    | 'share'
    | ((node: { name: string; value: number; share: number | undefined }) => string);
  /** Node names, each put in this order at the top of its column, above the nodes left out, which keep the order their links give them. A name no node has does nothing. */
  order?: readonly string[];
  /** Names the chart, the tooltip and the table write for the nodes, by node id, the name the links give a node; a node left out writes its id. `colors` and `order` still go by id. */
  labels?: Readonly<Record<string, string>>;
  /** Not used: the nodes are named on the chart. */
  legend?: boolean | LegendOptions;
};
export type SankeyRowProps<R> = SankeyBase & {
  /** Row objects, one link each, a row without a source or a target dropped; missing, null or empty draws an empty frame. */
  data?: readonly R[] | null;
  /** The field that names the node each link leaves, by name or as an accessor `(row, index) => value`; the first text field left when left out. */
  source?: Field<R>;
  /** The field that names the node each link reaches, by name or accessor; the next text field when left out. */
  target?: Field<R>;
  /** The field of numbers the ribbons are as wide as, by name or accessor; the only number field left when left out. */
  value?: YField<R>;
};
export type SankeyColumnProps<C> = SankeyBase & {
  /** An object of columns, arrays or typed arrays of one length, a link per index, one without a source or a target dropped; missing, null or empty draws an empty frame. */
  data?: C | null;
  /** The column that names the node each link leaves; the first text column left when left out. */
  source?: Name<C>;
  /** The column that names the node each link reaches; the next text column when left out. */
  target?: Name<C>;
  /** The column of numbers the ribbons are as wide as; the only number column left when left out. */
  value?: NumberColumn<C>;
};
type LooseSankeyProps = SankeyBase & {
  data?: readonly never[] | null;
  source?: string;
  target?: string;
  value?: string;
};

export type SankeyProps<D> = { data?: D | null } & (0 extends 1 & D
  ? LooseSankeyProps
  : [D] extends [ArrayLike<number | null | undefined> | readonly (readonly unknown[])[]]
    ? LooseSankeyProps
    : [D] extends [readonly (infer R)[]]
      ? SankeyRowProps<R>
      : [D] extends [Record<string, ArrayLike<unknown>>]
        ? SankeyColumnProps<D>
        : LooseSankeyProps);

type TreeProps = Unlinked & {
  /** A root `{ name, value, children }`, or a list of roots, where only a node without children counts by its value; missing, null or empty draws an empty frame. */
  data?: Nested | readonly Nested[] | null;
  /** One colour as text for every branch, a list with a colour for each root, or for each child of a single root, repeated when there are fewer, or an object by the name of that branch, where a branch left out keeps its slot. */
  colors?: string | PerSeries<string>;
  /** Writes each node's name on it, where there is room. @default true */
  text?: boolean;
  /** Not used: the nodes are named on the chart. */
  legend?: boolean | LegendOptions;
};
export type TreemapProps = TreeProps & {
  /** Each branch starts at this opacity, from 0 to 1, at its top and reaches its full colour at the bottom; solid when left out. */
  shade?: number;
};
export type SunburstProps = TreeProps & {
  /** Each branch runs smoothly from its full colour at the centre to this opacity at the rim; lighter ring by ring when left out. */
  shade?: number;
};
