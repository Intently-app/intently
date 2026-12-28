import { glob } from 'astro/loaders';
import { defineCollection, z } from 'astro:content';

/** Guides (/guides/<slug>/): how-tos about listening to, reading and memorising the Quran. */
const guide = z.object({
	title: z.string(),
	description: z.string(),
	pubDate: z.coerce.date(),
	updatedDate: z.coerce.date().optional(),
	/** Answer-first summary at the top of the guide (40-70 words). */
	answer: z.string(),
	draft: z.boolean().optional(),
	faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
});

const guides = defineCollection({ loader: glob({ base: './src/content/guides', pattern: '**/*.md' }), schema: guide });

/** The guides that are also in Bangla (/bn/guides/<slug>/), under the English guide's file name. */
const guidesBn = defineCollection({ loader: glob({ base: './src/content/guides-bn', pattern: '**/*.md' }), schema: guide });

export const collections = { guides, guidesBn };
