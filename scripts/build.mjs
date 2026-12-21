import { copyFileSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cssReferences, dist, htmlResources, localFile, openSite, origin, root } from './site.mjs';

const source = openSite(root);
const publish = new Set([
  'index.html', '404.html', 'ru/404.html', 'teachers/teachers.html',
  'en/index.html', 'ru/index.html', 'en/teachers/index.html', 'ru/teachers/index.html',
  'robots.txt', 'sitemap.xml', 'assets/fonts/OFL.txt',
]);

// Follow references only into public resource directories, never into new HTML pages.
function includeResource(file, ref) {
  const target = localFile(file, ref);
  if (!target || publish.has(target)) return;
  if (!/^(?:css\/.+\.css|js\/.+\.js|assets\/.+\.(?:svg|png|webp|jpe?g|gif|ico|woff2))$/i.test(target)) {
    throw new Error(file + ' references a file outside the publication list: ' + ref);
  }
  publish.add(target);
}

// Set iteration also visits newly discovered stylesheets and their font/image URLs.
for (const file of publish) {
  if (!source.files.has(file)) throw new Error('Missing publication file: ' + file);
  if (file.endsWith('.html')) {
    for (const ref of htmlResources(source.parsePage(file))) includeResource(file, ref);
  } else if (file.endsWith('.css')) {
    for (const ref of cssReferences(source.read(file))) includeResource(file, ref);
  }
}

// Keep the directory itself so a local preview server can stay open on Windows.
mkdirSync(dist, { recursive: true });
if (!lstatSync(dist).isDirectory() || realpathSync(dist) !== join(realpathSync(root), 'dist')) {
  throw new Error('Expected a regular dist directory inside the project');
}
for (const name of readdirSync(dist)) {
  const entry = join(dist, name);
  if (dirname(entry) !== dist) throw new Error('Invalid build output path: ' + entry);
  rmSync(entry, { recursive: true });
}
for (const file of publish) {
  const destination = join(dist, file);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(join(root, file), destination);
}

// Keep all three old URLs, without publishing the draft reviews or their styles.
function redirect(file, html) {
  const destination = join(dist, file);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, html);
}

redirect('reviews/reviews.html', `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${origin}/en/">
  <noscript><meta http-equiv="refresh" content="0; url=/en/"></noscript>
  <title>RedRover School</title>
</head>
<body>
  <a href="/en/" lang="en">English</a>
  <a href="/ru/" lang="ru">Русский</a>
  <script src="/js/redirect.js"></script>
</body>
</html>
`);

for (const lang of ['en', 'ru']) {
  const home = '/' + lang + '/';
  redirect(lang + '/reviews/index.html', `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${origin}${home}">
  <meta http-equiv="refresh" content="0; url=${home}">
  <title>RedRover School</title>
</head>
<body><a href="${home}">RedRover School</a></body>
</html>
`);
}

console.log('Built dist with ' + (publish.size + 3) + ' files, including 3 review redirects.');
