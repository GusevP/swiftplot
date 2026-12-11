import { BarePlot } from '@swiftplot/vue/bare';
import { createApp, h } from 'vue';

createApp({ render: () => h(BarePlot, { marks: [] }) }).mount(document.body);
