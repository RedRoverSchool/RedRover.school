https://RedRover.school

## Site checks

Run the same checks as GitHub Actions from the repository root with Node.js 20 or later.

```sh
node --test .github/tests/site.test.mjs
```

The checks run offline with no package installation or build step. They cover
HTML structure, local files and anchors, language switches, matching sections,
course and FAQ counts, teacher portraits, SEO metadata, the sitemap and legacy
redirects. The language checks flag likely untranslated paragraphs. Review the
meaning of the translations and the rendered layout manually.

When adding a public page, update both language versions, the indexed page
list in `.github/tests/site.test.mjs` and `sitemap.xml`. Keep draft pages and
error pages marked `noindex`.

The **Site checks** workflow runs on pull requests and supports manual runs.
It has read-only access and does not deploy the site.
