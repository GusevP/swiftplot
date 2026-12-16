import { loadScripted } from '../charts/mount';
import { whenNear } from '../charts/visible';

for (const demo of document.querySelectorAll<HTMLElement>('[data-story-scripted]'))
  whenNear(demo, () => {
    void loadScripted(demo.dataset.storyScripted!).then(mount =>
      mount(demo.querySelector<HTMLElement>('.chart')!),
    );
  });
