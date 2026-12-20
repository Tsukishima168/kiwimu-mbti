import { answerArticles } from '../data/answerArticles';

const xml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Only the public editorial guides belong in this feed. The URL is the stable ID.
export function answerFeed() {
  const items = [...answerArticles]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ slug, title, description }) => {
      const link = 'https://kiwimu.com/answers/' + encodeURIComponent(slug);
      return `    <item>
      <title>${xml(title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${xml(description)}</description>
    </item>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Kiwimu｜人格與甜點指南</title>
    <link>https://kiwimu.com/answers</link>
    <atom:link href="https://kiwimu.com/feed.xml" rel="self" type="application/rss+xml"/>
    <language>zh-TW</language>
    <description>月島甜點的人格測驗解讀、風味配對與送禮指南。</description>
${items.join('\n')}
  </channel>
</rss>
`;
}
