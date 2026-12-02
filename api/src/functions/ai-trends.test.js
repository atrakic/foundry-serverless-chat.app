const test = require('node:test');
const assert = require('node:assert/strict');
const { getLatestAiTrends, parseFeed } = require('./ai-trends');

test('parseFeed reads recent RSS items and Atom entries with valid links', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');
  const cutoff = new Date('2026-11-01T12:00:00.000Z').getTime();
  const feed = `
    <rss><channel>
      <item>
        <title>New AI &amp; robotics research</title>
        <link>https://example.com/rss-item</link>
        <pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate>
      </item>
      <item>
        <title>Old update</title>
        <link>https://example.com/old</link>
        <pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate>
      </item>
      <item>
        <title>Unsafe link</title>
        <link>javascript:alert(1)</link>
        <pubDate>Mon, 30 Nov 2026 10:00:00 GMT</pubDate>
      </item>
    </channel></rss>
    <feed>
      <entry>
        <title><![CDATA[New language model update]]></title>
        <link href="https://example.com/atom-entry" />
        <updated>2026-11-29T10:00:00Z</updated>
      </entry>
    </feed>`;

  assert.deepEqual(parseFeed(feed, 'Test Source', cutoff, now), [
    {
      title: 'New AI & robotics research',
      source: 'Test Source',
      publishedAt: '2026-11-30T10:00:00.000Z',
      url: 'https://example.com/rss-item'
    },
    {
      title: 'New language model update',
      source: 'Test Source',
      publishedAt: '2026-11-29T10:00:00.000Z',
      url: 'https://example.com/atom-entry'
    }
  ]);
});

test('getLatestAiTrends filters and sorts headlines while tolerating a failed feed', async () => {
  const originalFetch = global.fetch;
  const mostRecentDate = new Date(Date.now() - 30_000).toUTCString();
  const recentDate = new Date(Date.now() - 60_000).toUTCString();
  const olderDate = new Date(Date.now() - 120_000).toUTCString();
  const errors = [];
  global.fetch = async url => {
    if (url.includes('huggingface.co')) return { ok: false, status: 503 };

    const title = url.includes('deepmind.google')
      ? 'AI agents in research'
      : url.includes('openai.com')
        ? 'AI agent capabilities'
        : 'Research on AI agents';
    const pubDate = url.includes('deepmind.google')
      ? mostRecentDate
      : url.includes('microsoft.com')
        ? olderDate
        : recentDate;
    return {
      ok: true,
      text: async () => `<rss><channel><item><title>${title}</title><link>https://example.com/${encodeURIComponent(title)}</link><pubDate>${pubDate}</pubDate></item></channel></rss>`
    };
  };

  try {
    const result = await getLatestAiTrends(
      { topic: 'agents', max_items: 1 },
      error => errors.push(error)
    );

    assert.equal(result.successfulSources, 3);
    assert.equal(result.articles.length, 1);
    assert.equal(result.articles[0].title, 'AI agents in research');
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Hugging Face/);
  } finally {
    global.fetch = originalFetch;
  }
});
