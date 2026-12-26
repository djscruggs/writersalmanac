import {readFile, writeFile} from 'node:fs/promises';
import type {Episode} from './feed.ts';

export interface Store {
  imageUrl: string;
  episodes: Episode[];
}

const DATA_FILE = new URL('../data/episodes.json', import.meta.url);

export async function readStore(): Promise<Store> {
  return JSON.parse(await readFile(DATA_FILE, 'utf8')) as Store;
}

export async function writeStore(store: Store): Promise<void> {
  await writeFile(DATA_FILE, JSON.stringify(store, null, 2) + '\n');
}
