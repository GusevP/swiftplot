import type { APIRoute } from 'astro';
import { fixtures } from '../../examples/fixtures';
import { examples, unlisted } from '../../examples/index';
import { contents } from '../../examples/tree';
import { storyExamples, storyScripted } from '../../stories/index';

export function getStaticPaths() {
  const files = new Map<string, unknown>();
  const named = [
    ...[...examples.values(), ...unlisted, ...fixtures, ...storyExamples].map(({ id, data }) => ({
      id,
      file: data.file,
      value: contents(data),
    })),
    ...storyScripted.flatMap(({ chart, files }) => files.map(f => ({ id: chart.id, ...f }))),
  ];
  for (const { id, file, value } of named) {
    if (files.has(file) && files.get(file) !== value)
      throw new Error(`example "${id}": another example's data is also named ${file}`);
    files.set(file, value);
  }
  return [...files].map(([file, value]) => ({ params: { file }, props: { value } }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props.value), { headers: { 'Content-Type': 'application/json' } });
