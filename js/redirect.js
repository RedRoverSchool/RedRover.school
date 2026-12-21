// Only the old entry points use ?lang=. Localized pages are plain HTML.
const target = new URL(window.location.href);
const requested = target.searchParams.get("lang") || "";
const language = /^ru(?:[-_]|$)/i.test(requested) ? "ru" : "en";
target.pathname = document.querySelector('a[lang="' + language + '"]').pathname;
target.searchParams.delete("lang");
window.location.replace(target.href);
