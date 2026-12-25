import { beside, ComboChart } from '@swiftplot/react';
import { useState } from 'react';
import type { Hover, Layout } from 'swiftplot';

const nights = [
  { night: 'Mon', booked: 82, seats: 240 },
  { night: 'Tue', booked: 96, seats: 240 },
  { night: 'Wed', booked: 128, seats: 240 },
  { night: 'Thu', booked: 104, seats: 240 },
  { night: 'Fri', booked: 167, seats: 240 },
  { night: 'Sat', booked: 176, seats: 240 },
  { night: 'Sun', booked: 121, seats: 240 },
];

function Card({ hit, layout }: { hit: NonNullable<Hover['hit']>; layout: Layout }) {
  const night = nights[hit.source ?? -1];
  return (
    night && (
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: beside(hit.px, hit.py, layout),
          width: 'max-content',
          padding: '8px 12px',
          border: '1px solid',
          borderRadius: 8,
          background: 'Canvas',
          color: 'CanvasText',
        }}
      >
        <b>{night.night}</b>
        <div>
          {night.booked} of {night.seats} seats booked
        </div>
      </div>
    )
  );
}

export function Chart() {
  const [dim, setDim] = useState(true);
  const [crosshair, setCrosshair] = useState(true);
  const [hoverColor, setHoverColor] = useState(true);
  return (
    <>
      <p style={{ display: 'flex', gap: 16 }}>
        <label>
          <input type="checkbox" checked={dim} onChange={e => setDim(e.target.checked)} /> Dim
        </label>
        <label>
          <input type="checkbox" checked={crosshair} onChange={e => setCrosshair(e.target.checked)} />{' '}
          Crosshair
        </label>
        <label>
          <input type="checkbox" checked={hoverColor} onChange={e => setHoverColor(e.target.checked)} /> Hover
          colour
        </label>
      </p>
      <ComboChart
        data={nights}
        x="night"
        bars="booked"
        lines="seats"
        height={320}
        tooltip={false}
        dim={dim ? 0.3 : false}
        crosshair={crosshair}
        hoverColor={hoverColor ? '#f59e0b' : undefined}
      >
        {(layout, hover) => hover?.hit && <Card hit={hover.hit} layout={layout} />}
      </ComboChart>
    </>
  );
}
