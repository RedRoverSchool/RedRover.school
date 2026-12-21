https://RedRover.school

## Local checks and Pages build

Run these commands from the repository root with Node.js 20 or later.

```sh
node --test .github/tests/site.test.mjs
node scripts/build.mjs
node .github/tests/site.test.mjs --dist
```

The checks run offline without installing packages. They cover
HTML structure, local files and anchors, language switches, matching sections,
course and FAQ counts, teacher portraits, SEO metadata, the sitemap and legacy
redirects. The language checks flag likely untranslated paragraphs. Review the
meaning of the translations and the rendered layout manually.

The build replaces the contents of the ignored `dist/` directory. Keep source files outside it.
To preview the release, serve `dist/` as the document root of a static HTTP server.
The build copies the public pages listed in `scripts/build.mjs`, the referenced
styles, scripts, images and fonts, the font license, robots.txt and the sitemap.
The tests check this directory separately before upload.

Draft reviews stay in the repository. The build generates redirects from
`/ru/reviews/` to `/ru/` and from `/en/reviews/` to `/en/`.
`/reviews/reviews.html?lang=ru` goes directly to `/ru/` through the legacy
language selector. It defaults to English without JavaScript.

For a new public page, update both languages, the publication list, the
indexed page list in `.github/tests/site.test.mjs` and `sitemap.xml`.

## GitHub Pages

Pull requests and manual runs of **Site checks** only build and test the site.
Every push to `main`, including a merged pull request, starts **Deploy GitHub
Pages**. It runs the same checks and uploads only `dist/`. The deploy job
publishes that exact artifact after all checks pass. Deployments are serialized.

### One-time switch from branch publishing

1. Confirm that **Site checks** passes on the pull request.
2. Before merging, open **Settings → Pages → Build and deployment** and set
   **Source** to **GitHub Actions**. Skip the suggested templates. Publishing
   from the branch root would bypass the file selection in this build.
3. Verify that **Custom domain** is still `redrover.school`. The repository
   `CNAME` supplies the domain to the build and tests. GitHub Actions uses
   the Pages setting for the domain.
4. Merge into `main`. Check the **Deploy GitHub Pages** run and verify
   both languages and the legacy redirects on the custom domain.
