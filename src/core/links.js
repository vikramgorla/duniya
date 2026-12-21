// @ts-check
// Links in an answer, the way a chat app shows them (2.58, 103): as they are. Markdown links become "title (url)". A model
// that searched the web marks each fact with its source, "([example.com](https://example.com/page?utm_source=…))":
// readable on a web page, clutter in a chat, so those marks leave the sentence and the pages go under the answer.
const MAX_SOURCES = 2;
const MARKDOWN_LINK = /\[([^\]\n]{1,200})\]\((https?:\/\/[^)\s]+)\)/g;
const SOURCE_MARK = /[ \t]*\((?:\[[^\]\n]{1,200}\]\(https?:\/\/[^)\s]+\)[\s,;]*)+\)/g; // one or more links in brackets
const ANY_URL = /https?:\/\/[^\s)<>"']+/g;
const TRACKING = /^utm_/;

const siteOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isSiteName = (title, url) => title.trim().toLowerCase().replace(/^www\./, '') === siteOf(url);

/** The address without its utm_* tracking; an address that has none stays exactly as written. */
export function withoutTracking(url) {
  if (!url.includes('utm_')) return url;
  try {
    const u = new URL(url);
    for (const name of [...u.searchParams.keys()]) if (TRACKING.test(name)) u.searchParams.delete(name);
    return u.href;
  } catch { return url; }
}

/** Takes the source marks out of the text: { text, urls } (marks whose links are all named after their site). */
function takeSourceMarks(text) {
  const urls = [];
  const out = text.replace(SOURCE_MARK, (mark) => {
    const links = [...mark.matchAll(MARKDOWN_LINK)];
    if (!links.every(([, title, url]) => isSiteName(title, url))) return mark;
    urls.push(...links.map((l) => l[2]));
    return '';
  });
  return { text: out, urls };
}

/**
 * An answer's links, ready for a chat. `cited`: pages the provider's own web search says it used (shown when the answer
 * names none itself). At most MAX_SOURCES pages are listed under the answer.
 */
export function chatLinks(answer, cited = []) {
  if (!answer) return answer;
  const { text: unmarked, urls } = takeSourceMarks(answer);
  const text = unmarked
    .replace(MARKDOWN_LINK, (m, title, url) => (title === url || isSiteName(title, url) ? url : `${title} (${url})`))
    .replace(ANY_URL, withoutTracking);
  const own = text.match(ANY_URL) || [];
  const sources = (urls.length ? urls : own.length ? [] : cited.map((s) => s.url)).map(withoutTracking).filter((u) => !own.includes(u));
  const listed = [...new Set(sources)].slice(0, MAX_SOURCES);
  return listed.length ? `${text.trimEnd()}\n\n${listed.join('\n')}` : text;
}
