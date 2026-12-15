// Keeps npm's Astro layout. Under npm, Astro 5.16.2 sat at the repo root (installed for these plugins' peer
// requirement) while each site ran its own Astro 7 from apps/<app>/node_modules. These three plugins live at the
// root, so under npm they loaded Astro 5: @astrojs/cloudflare 12.6.12 (peer astro ^5.7), @astrojs/mdx 4.3.12
// (peer ^5; imports astro/jsx/rehype.js, gone in Astro 7) and @astrojs/rss 4.0.14 (imports astro/zod without
// declaring astro; Astro 5's zod 3 has z.function().returns, Astro 7's zod 4 does not). pnpm would hand them the
// sites' Astro 7 and the builds change or fail, so each gets Astro 5.16.2 as its own dependency, as under npm.
// Remove an entry when its plugin moves to a version made for Astro 7.
const ASTRO_5 = { '@astrojs/cloudflare': '12.6.12', '@astrojs/mdx': '4.3.12', '@astrojs/rss': '4.0.14' };
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (Object.hasOwn(ASTRO_5, pkg.name) && ASTRO_5[pkg.name] === pkg.version) {
        if (pkg.peerDependencies) delete pkg.peerDependencies.astro;
        if (pkg.peerDependenciesMeta) delete pkg.peerDependenciesMeta.astro;
        pkg.dependencies = { ...pkg.dependencies, astro: '5.16.2' };
      }
      return pkg;
    },
  },
};
