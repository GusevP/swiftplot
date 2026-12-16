import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { llms } from '../llms';

const entries = async (name: 'guides' | 'stories') =>
  (await getCollection(name))
    .toSorted((a, b) => a.data.order - b.data.order)
    .map(e => ({ id: e.id, ...e.data }));

export const GET: APIRoute = async ({ site }) =>
  new Response(llms(site!, await entries('guides'), await entries('stories')), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
