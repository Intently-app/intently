import { getCollection } from 'astro:content';
import { app } from '@intently/registry';
import { appLlmsTxt } from '@intently/ui/llms';
import { content } from '../content';
import { bn } from '../data/bn';
import { FEATURES } from '../data/features';
import { SURAHS } from '../lib/quran';

const ORIGIN = 'https://qiraat.liveintently.app';

export async function GET() {
	const guides = await getCollection('guides', (g) => !g.data.draft);
	const guidesBn = await getCollection('guidesBn', (g) => !g.data.draft);
	const extra = `
## Features

${FEATURES.map((f) => `- [${f.h1}](${ORIGIN}/features/${f.slug}/): ${f.description}`).join('\n')}

## Guides

${guides.map((g) => `- [${g.data.title}](${ORIGIN}/guides/${g.id}/): ${g.data.description}`).join('\n')}

## In Bangla (বাংলা)

- [${bn.home.title}](${ORIGIN}/bn/): ${bn.home.description}
- [${bn.voices.title}](${ORIGIN}/bn/features/quran-bangla-translation-audio/): ${bn.voices.description}
${guidesBn.map((g) => `- [${g.data.title}](${ORIGIN}/bn/guides/${g.id}/): ${g.data.description}`).join('\n')}

## Surahs

Each surah page gives the name, meaning, Meccan or Medinan period, ayah count, recitation length and the opening ayahs in Arabic with the Saheeh International English translation. [All 114 surahs](${ORIGIN}/surah/).

${SURAHS.map((s) => `- [${s.number}. ${s.simpleName} (${s.meaning})](${ORIGIN}/surah/${s.slug}/)`).join('\n')}
`;
	return new Response(appLlmsTxt(app('qiraat'), content) + extra, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
