import { glob } from 'astro/loaders';
import { defineCollection, z } from 'astro:content';

/** Guides (/guides/<slug>/): how-tos about listening to, reading and memorising the Quran. */
const guides = defineCollection({
	loader: glob({ base: './src/content/guides', pattern: '**/*.md' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		/** Answer-first summary at the top of the guide (40-70 words). */
		answer: z.string(),
		draft: z.boolean().optional(),
		faq: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
	}),
});

export const collections = { guides };
