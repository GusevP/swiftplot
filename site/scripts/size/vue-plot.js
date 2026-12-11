import { Plot } from '@swiftplot/vue';
import { createApp, h } from 'vue';

createApp({ render: () => h(Plot, { marks: [] }) }).mount(document.body);
