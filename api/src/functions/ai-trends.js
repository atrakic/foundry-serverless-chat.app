const FEEDS = [
  { name: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { name: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
  { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml' },
  { name: 'Microsoft Research', url: 'https://www.microsoft.com/en-us/research/feed/' }
];

const FEED_TIMEOUT_MS = 8000;

async function getLatestAiTrends(args = {}, onSourceError = () => {}) {
  const { topic = '', days = 30, max_items: maxItems = 5 } = args;

  if (typeof topic !== 'string' || topic.length > 100) {
    throw new Error('topic must be a string of at most 100 characters.');
  }
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new Error('days must be an integer between 1 and 90.');
  }
  if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 5) {
    throw new Error('max_items must be an integer between 1 and 5.');
  }

  const now = new Date();
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  const results = await Promise.allSettled(FEEDS.map(async feed => {
    const response = await fetch(feed.url, {
      headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS)
    });

    if (!response.ok) {
      throw new Error(`${feed.name} feed returned HTTP ${response.status}.`);
    }

    return parseFeed(await response.text(), feed.name, cutoff, now);
  }));

  const articles = [];
  let successfulSources = 0;
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successfulSources += 1;
      articles.push(...result.value);
    } else {
      onSourceError(`${FEEDS[index].name}: ${result.reason?.message || String(result.reason)}`);
    }
  });

  if (successfulSources === 0) {
    throw new Error('Could not retrieve updates from any AI news feed.');
  }

  const query = topic.trim().toLowerCase();
  const filteredArticles = articles
    .filter(article => !query || article.title.toLowerCase().includes(query))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, maxItems);

  return {
    retrievedAt: now.toISOString(),
    windowDays: days,
    successfulSources,
    articles: filteredArticles
  };
}

function parseFeed(xml, source, cutoff, now) {
  const entries = xml.match(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1\s*>/gi) || [];
  return entries.flatMap(entry => {
    const title = extractText(entry, 'title');
    const published = extractText(entry, 'pubDate|published|updated');
    const publishedAt = new Date(published);
    const link = extractLink(entry);

    if (!title || !link || !Number.isFinite(publishedAt.getTime())) return [];
    if (publishedAt.getTime() < cutoff || publishedAt.getTime() > now.getTime()) return [];

    return [{
      title: title.slice(0, 300),
      source,
      publishedAt: publishedAt.toISOString(),
      url: link
    }];
  });
}

function extractText(xml, tagPattern) {
  const match = xml.match(new RegExp(`<(${tagPattern})\\b[^>]*>([\\s\\S]*?)<\\/\\1\\s*>`, 'i'));
  if (!match) return '';

  return decodeXml(match[2])
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLink(entry) {
  const atomLink = entry.match(/<link\b([^>]*)\/?\s*>/i);
  const href = atomLink?.[1].match(/\bhref=["']([^"']+)["']/i)?.[1];
  const rssLink = extractText(entry, 'link');
  const value = href || rssLink;

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => decodeCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => decodeCodePoint(parseInt(code, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function decodeCodePoint(codePoint) {
  return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '';
}

module.exports = { getLatestAiTrends, parseFeed };
