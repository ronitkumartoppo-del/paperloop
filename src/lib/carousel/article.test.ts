import { test } from "node:test";
import assert from "node:assert/strict";
import { isPrivateAddress, parseArticle } from "./article.functions.ts";

const PAGE = `<!doctype html><html><head>
<title>Hackers breach FBI crime data centre again | Example News</title>
<meta property="og:site_name" content="Example News">
<meta property="article:published_time" content="2026-11-28T09:30:00Z">
</head><body>
<header><nav><a href="/">Home</a> <a href="/world">World</a> <a href="/tech">Tech</a> <a href="/sport">Sport</a> <button>Subscribe now!</button></nav></header>
<div class="cookie-banner">We use cookies to improve your experience. <button>Accept all</button></div>
<aside class="ad">ADVERTISEMENT: Buy the new SuperPhone today, 40% off</aside>
<main><article>
<h1>Hackers breach FBI crime data centre again</h1>
<p class="byline">By Jane Doe</p>
<p>Officials confirmed on Tuesday that a criminal intelligence database run by the FBI was accessed without permission for the second time this year, according to a statement from the bureau.</p>
<p>The bureau said the intrusion was detected on Monday evening and that the affected system was taken offline within hours. It did not say how many records were exposed.</p>
<p>A spokesperson said investigators had not yet identified who was responsible, and declined to comment on reports that the attackers used stolen staff passwords.</p>
<p>The same system was breached in March, when officials said a contractor's account had been compromised. Lawmakers have since asked for a review of how the bureau protects shared databases.</p>
</article></main>
<section class="related"><h2>You may also like</h2><ul><li><a href="/a">10 celebrities who quit social media</a></li><li><a href="/b">This one trick saves you money</a></li></ul></section>
<section class="comments"><h2>Comments (342)</h2><p>first!!</p></section>
<footer>© 2026 Example News · Privacy · Careers · Contact</footer>
</body></html>`;

test("keeps the article and drops the clutter", async () => {
  const a = await parseArticle(PAGE, "https://news.example.com/fbi-breach");
  assert.match(a.text, /accessed without permission for the second time/);
  assert.match(a.text, /Lawmakers have since asked for a review/);
  for (const junk of ["Subscribe now", "cookies", "SuperPhone", "celebrities", "first!!", "Careers"]) {
    assert.doesNotMatch(a.text, new RegExp(junk), `should drop "${junk}"`);
  }
  assert.equal(a.site, "Example News");
  assert.equal(a.published, "2026-11-28T09:30:00Z");
  assert.match(a.title, /Hackers breach FBI crime data centre again/);
});

test("rejects pages with no real article", async () => {
  await assert.rejects(
    parseArticle("<html><body><nav>Home</nav><p>Loading…</p></body></html>", "https://x.example.com"),
    /Couldn't find an article/,
  );
});

test("private addresses are refused", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.20.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "151.101.1.69", "2606:4700::1111", "::ffff:808:808", "2001:db8::1:2"]) assert.equal(isPrivateAddress(ip), false, ip);
});
