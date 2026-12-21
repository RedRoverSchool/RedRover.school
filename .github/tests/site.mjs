import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const read = file => readFileSync(join(root, file), 'utf8');

function* walk(dir = '') {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const file = dir + entry.name;
    if (entry.isDirectory()) yield* walk(file + '/');
    if (entry.isFile()) yield file;
  }
}

// Keep the actual spelling so checks on Windows also catch Linux path errors.
export const files = new Set(walk());
export const origin = 'https://' + read('CNAME').trim();
export const urlOf = file => new URL(file.replace(/(^|\/)index\.html$/, '$1'), origin).href;

const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));

// Check the site's explicitly closed HTML and inline SVG. Skip comments and
// treat script/style contents as text, including '<' in inline JavaScript.
export function parsePage(file) {
  const html = read(file);
  const elements = [];
  const stack = [];
  const ids = new Set();
  const errors = [];
  const tags = /<!--[\s\S]*?-->|<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/g;
  for (const match of html.matchAll(tags)) {
    const [, closing, name, attributes] = match;
    const parent = stack.at(-1);
    if (['script', 'style'].includes(parent?.tag) && !(closing && name === parent.tag)) continue;
    if (!name) continue;
    const tag = name.toLowerCase();
    const where = file + ':' + html.slice(0, match.index).split('\n').length;
    if (closing) {
      if (parent?.tag !== tag) {
        errors.push(where + ' unexpected </' + tag + '>, open tag: ' + parent?.tag);
        break;
      }
      stack.pop();
      const body = html.slice(parent.start, match.index);
      parent.text = tag === 'script' ? body : body.replace(/<[^>]*>/g, '').trim();
      continue;
    }

    const attrs = Object.create(null);
    for (const [, key, double, single, bare] of attributes.matchAll(/([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) {
      const attr = key.toLowerCase();
      if (attr in attrs) errors.push(where + ' duplicate attribute ' + attr);
      attrs[attr] = (double ?? single ?? bare ?? '').replaceAll('&amp;', '&');
    }
    if ('id' in attrs) {
      if (!attrs.id || /\s/.test(attrs.id) || ids.has(attrs.id)) errors.push(where + ' invalid or duplicate id=' + attrs.id);
      ids.add(attrs.id);
    }
    const element = { tag, attrs, where, parentTag: parent?.tag, text: '', start: match.index + match[0].length };
    elements.push(element);
    if (!voidTags.has(tag) && !attributes.endsWith('/')) stack.push(element);
  }
  if (stack.length) errors.push(stack.at(-1).where + ' unclosed <' + stack.at(-1).tag + '>');

  function all(tag, attr, value) {
    return elements.filter(e => e.tag === tag && (!attr || e.attrs[attr] === value));
  }

  function one(tag, attr, value) {
    const found = all(tag, attr, value);
    const selector = attr ? tag + '[' + attr + '=' + value + ']' : tag;
    assert.equal(found.length, 1, file + ' expected one ' + selector + ', found ' + found.length);
    return found[0];
  }

  return { file, html, elements, ids, errors, all, one };
}
