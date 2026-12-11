import { BarePlot } from '@swiftplot/react/bare';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.body).render(createElement(BarePlot, { marks: [] }));
