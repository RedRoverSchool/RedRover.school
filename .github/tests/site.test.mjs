import assert from 'node:assert/strict';
import test from 'node:test';
import { Script } from 'node:vm';
import { files, origin, parsePage, read, urlOf } from './site.mjs';

const pages = new Map();
for (const file of files) {
  if (file.endsWith('.html')) pages.set(file, parsePage(file));
}

const redirects = new Map([
  ['index.html', ''],
  ['teachers/teachers.html', 'teachers/'],
  ['reviews/reviews.html', 'reviews/'],
]);
const languages = ['en', 'ru'];
const locales = { en: 'en_US', ru: 'ru_RU' };
const home = lang => lang + '/index.html';
const teachers = lang => lang + '/teachers/index.html';
const indexed = languages.flatMap(lang => [home(lang), teachers(lang)]);

function checkLink(file, ref, where) {
  assert.ok(ref?.trim() && ref !== '#', where + ' missing URL');
  const url = new URL(ref, urlOf(file));
  if (url.origin !== origin) return;
  const path = decodeURIComponent(url.pathname.slice(1));
  const target = path + (url.pathname.endsWith('/') ? 'index.html' : '');
  assert.ok(files.has(target), where + ' missing file or incorrect case: ' + ref);
  if (url.hash && target.endsWith('.html')) {
    assert.ok(pages.get(target).ids.has(decodeURIComponent(url.hash.slice(1))), where + ' missing anchor: ' + ref);
  }
}

for (const [file, page] of pages) {
  const { html, elements, errors, one, all } = page;
  const lang = file.startsWith('ru/') ? 'ru' : 'en';

  test(file + ' | HTML structure and accessibility', () => {
    assert.deepEqual(errors, []);
    assert.match(html, /^\s*<!doctype html>/i);
    assert.equal(one('html').attrs.lang, lang);
    one('head');
    one('body');
    assert.ok(one('title').text, 'Empty title');
    if (!redirects.has(file)) {
      one('main');
      assert.ok(one('h1').text, 'Empty h1');
    }
    for (const { attrs, where } of all('img')) {
      assert.ok('alt' in attrs, where + ' missing alt');
      assert.ok(Number(attrs.width) > 0 && Number(attrs.height) > 0, where + ' missing image dimensions');
    }
  });

  test(file + ' | internal links, anchors and resources', () => {
    for (const { tag, attrs, where } of elements) {
      if ('href' in attrs || tag === 'a' || tag === 'link') checkLink(file, attrs.href, where);
      if ('src' in attrs || tag === 'img') checkLink(file, attrs.src, where);
      if (tag === 'meta' && (attrs.property === 'og:image' || attrs.name === 'twitter:image')) {
        checkLink(file, attrs.content, where);
      }
    }
  });

  if (redirects.has(file)) continue;

  test(file + ' | language switch and localized text', () => {
    const other = lang === 'ru' ? 'en' : 'ru';
    const target = file.endsWith('404.html')
      ? (other === 'ru' ? 'ru/404.html' : '404.html')
      : file.replace(/^(en|ru)\//, other + '/');
    const link = one('a', 'hreflang', other).attrs;
    assert.equal(link.lang, other);
    assert.equal(new URL(link.href, urlOf(file)).href, urlOf(target));

    // Allow technical names in Latin script. Flag whole paragraphs in the wrong language.
    const cyrillic = /[а-яё]/i;
    for (const { text, attrs, where } of [...all('h1'), ...all('p')]) {
      assert.ok(text, where + ' empty translation');
      if (attrs.lang && attrs.lang !== lang) continue;
      if (lang === 'en') assert.doesNotMatch(text, cyrillic, where + ' unexpected Cyrillic');
      if (lang === 'ru' && text.length >= 25) assert.match(text, cyrillic, where + ' check Russian translation');
    }
  });

  test(file + ' | search metadata', () => {
    const robots = all('meta', 'name', 'robots').map(m => m.attrs.content).join(',');
    if (!indexed.includes(file)) {
      assert.match(robots, /\bnoindex\b/i);
      return;
    }
    assert.doesNotMatch(robots, /\b(noindex|none)\b/i);
    const meta = key => one('meta', key.startsWith('og:') ? 'property' : 'name', key).attrs.content;
    const url = urlOf(file);
    assert.equal(one('link', 'rel', 'canonical').attrs.href, url);
    for (const key of [...languages, 'x-default']) {
      const prefix = key === 'x-default' ? 'en' : key;
      const alternate = one('link', 'hreflang', key).attrs;
      assert.equal(alternate.rel, 'alternate');
      assert.equal(alternate.href, urlOf(file.replace(/^(en|ru)\//, prefix + '/')));
    }
    assert.ok(meta('description')?.trim(), 'Missing page description');
    assert.equal(meta('og:url'), url);
    assert.equal(meta('og:locale'), locales[lang]);
    assert.equal(meta('og:locale:alternate'), locales[lang === 'ru' ? 'en' : 'ru']);
    for (const prefix of ['og:', 'twitter:']) {
      assert.equal(meta(prefix + 'title'), one('title').text);
      assert.equal(meta(prefix + 'description'), meta('description'));
      assert.ok(meta(prefix + 'image:alt')?.trim(), 'Missing image description');
      assert.ok(meta(prefix + 'image')?.startsWith(origin + '/assets/'), 'Expected an absolute image URL');
    }
    const data = JSON.parse(one('script', 'type', 'application/ld+json').text);
    assert.equal(data['@context'], 'https://schema.org');
    if (file === home(lang)) {
      assert.equal(data['@type'], 'EducationalOrganization');
      checkLink(file, data.logo, 'JSON-LD logo');
      checkLink(file, data.image, 'JSON-LD image');
    } else {
      assert.equal(data['@type'], 'BreadcrumbList');
      assert.deepEqual(data.itemListElement.map(item => item.item), [urlOf(home(lang)), url]);
    }
  });
}

test('Local stylesheets and scripts', () => {
  for (const file of files) {
    if (file.endsWith('.js')) new Script(read(file), { filename: file });
    if (!file.endsWith('.css')) continue;
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, ref] of css.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/gi)) {
      checkLink(file, ref, file);
    }
  }
});

test('Russian and English pages have matching sections, courses, FAQ and teachers', () => {
  const structure = languages.map(lang => {
    const main = pages.get(home(lang));
    const directory = pages.get(teachers(lang));
    const titles = main.all('h3', 'class', 'our-courses-item-title');
    const questions = main.all('summary', 'class', 'accordion');
    const names = directory.all('h2', 'class', 'teachers-name').map(e => e.text);
    const portraits = page => page.all('img', 'class', 'teachers-image').map(e => e.attrs.src);
    const photos = portraits(directory);
    assert.ok(titles.length && questions.length && names.length, lang + ' missing content');
    assert.equal(main.all('p', 'class', 'our-courses-item-description').length, titles.length, lang + ' course descriptions');
    assert.equal(main.all('div', 'class', 'panel').length, questions.length, lang + ' FAQ answers');
    assert.equal(directory.all('p', 'class', 'teachers-description-text').length, names.length, lang + ' teacher bios');
    assert.equal(new Set(names).size, names.length, lang + ' duplicate teacher');
    assert.equal(names.length, photos.length + directory.all('div', 'class', 'teacher-initials').length);
    for (const element of [...titles, ...questions, ...main.all('div', 'class', 'panel')]) {
      assert.ok(element.text, element.where + ' empty translation');
    }
    for (const photo of portraits(main)) assert.ok(photos.includes(photo), lang + ' unknown teacher: ' + photo);
    return {
      sections: main.all('section').map(e => e.attrs.id).filter(Boolean),
      courses: titles.length,
      questions: questions.length,
      teacherCount: names.length,
      photos,
      featured: portraits(main),
    };
  });
  assert.deepEqual(structure[0], structure[1]);
});

test('Sitemap lists exactly the public pages and robots.txt points to it', () => {
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /<urlset\b[^>]*xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
  assert.match(sitemap, /<\/urlset>\s*$/);
  const locations = Array.from(sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g), m => m[1]);
  assert.deepEqual(locations.sort(), indexed.map(urlOf).sort());
  const robots = read('robots.txt');
  assert.ok(robots.split(/\r?\n/).includes('Sitemap: ' + origin + '/sitemap.xml'));
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/im);
});

// Run the shipped redirect against the actual language links on each legacy page.
for (const [file, suffix] of redirects) {
  test(file + ' | legacy redirects and fallback without JavaScript', () => {
    const { one } = pages.get(file);
    one('script', 'src', '/js/redirect.js');
    const fallback = one('meta', 'http-equiv', 'refresh');
    assert.equal(fallback.parentTag, 'noscript');
    assert.equal(fallback.attrs.content, '0; url=/en/' + suffix);
    const document = {
      querySelector(selector) {
        const [, lang] = /^a\[lang="(en|ru)"\]$/.exec(selector);
        return new URL(one('a', 'lang', lang).attrs.href, urlOf(file));
      },
    };
    const redirect = new Script(read('js/redirect.js'), { filename: 'js/redirect.js' });
    for (const [request, expected] of [
      ['', 'en'], ['en', 'en'], ['ru', 'ru'], ['RU', 'ru'],
      ['ru-RU', 'ru'], ['ru_RU', 'ru'], ['de', 'en'],
    ]) {
      const source = new URL(urlOf(file));
      if (request) source.searchParams.set('lang', request);
      source.searchParams.set('ref', 'school');
      source.hash = 'courses';
      const calls = [];
      const location = { href: source.href, replace: url => calls.push(url) };
      redirect.runInNewContext({ window: { location }, document, URL }, { timeout: 1000 });
      assert.deepEqual(calls, [origin + '/' + expected + '/' + suffix + '?ref=school#courses'], source.href);
    }
  });
}
