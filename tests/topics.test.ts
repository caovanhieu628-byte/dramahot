// Topic pages: which articles a topic takes, and their counts.
// Written before the code, from the ways it can go wrong:
// - a company topic takes an article about another company that only mentions it (several subjects,
//   its name nowhere in the title), or drops one about it whose title names it in English, in another
//   case, next to Chinese text, or only by a product (it is the article's only subject);
// - a Latin name matches inside another word ("Klingons" is not Kling); a headline naming a company
//   that is not a subject of the article gets in;
// - a genre topic stops taking its tags;
// - withdrawn or not yet released articles appear in a list or a count;
// - an article or story page names a topic its reports do not belong to;
// - an article page cannot tell which of its tags are a topic's own, so they link to filtered lists;
// - a topic without content has no page, or an unknown slug or a page past the end has one.
import { fact, mediaSource as MEDIA, officialSource as OFFICIAL, report, story, topicTag as T } from "./topic-fixtures.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { TOPICS, loadTopicPage, listTopicSummaries, topicsOfStory } from "@aihot/backend/publication/topics";
import { buildApp } from "../apps/api/src/app.ts";

const app = await buildApp();

before(async () => {
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES
    (${OFFICIAL}, 'Official', 'rss', 'T1', 'editorial', '2100-01-01'),
    (${MEDIA}, 'Media', 'rss', 'T2', 'editorial', '2100-01-01')`;
});
after(async () => {
  await app.close();
  await stopBoss();
  await closeDb();
});

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);
const ids = (items: Array<{ id: string }>) => items.map((i) => i.id);
const page = async (slug: string, p = 1) => {
  const data = await loadTopicPage(slug, p, new Date());
  assert.ok(data, `${slug} page ${p}`);
  return data;
};
/** Every article of a topic, over all its pages. */
async function members(slug: string): Promise<string[]> {
  const first = await page(slug);
  const out = ids(first.items);
  for (let p = 2; p <= first.pageCount; p++) out.push(...ids((await page(slug, p)).items));
  return out;
}

test("a company topic takes the articles about it, not the ones that only mention it", async () => {
  // 公司主题：可灵（kling）。实体别名（可灵 / Kling）与标题出现位置都参与判定。
  const about = await report({ at: hoursAgo(30), title: `可灵 4.0 上线智能分镜 ${T}`, subjects: ["kling"] });
  const product = await report({ at: hoursAgo(31), title: `可灵新版能力更新 ${T}`, subjects: ["kling"] });
  const english = await report({ at: hoursAgo(32), title: `新模型发布 ${T}`, originalTitle: `Kling launches a model ${T}`, subjects: ["kling", "hongguo"] });
  const onlyMention = await report({ at: hoursAgo(33), title: `红果起诉上游版权方 ${T}`, subjects: ["hongguo", "kling", "vidu"] });
  const klingons = await report({ at: hoursAgo(36), title: `Klingons 标准发布，红果参与 ${T}`, subjects: ["hongguo", "kling"] });
  const adjacent = await report({ at: hoursAgo(37), title: `发布Kling的新模型 ${T}`, subjects: ["kling", "hongguo"] });
  const headline = await report({ at: hoursAgo(38), title: `可灵 被一篇盘点提到 ${T}`, subjects: ["tencent"] });
  const genre = await report({ at: hoursAgo(39), title: `霸总短剧爆款复盘 ${T}`, tags: ["霸总"] });

  const kling = await members("kling");
  for (const id of [about, product, english, adjacent]) assert.ok(kling.includes(id), "about Kling");
  for (const id of [onlyMention, klingons, headline]) assert.ok(!kling.includes(id), "only mentions Kling");
  const hongguo = await members("hongguo");
  for (const id of [onlyMention, klingons]) assert.ok(hongguo.includes(id), "about Hongguo (its name is in the title)");
  for (const id of [english, adjacent]) assert.ok(!hongguo.includes(id), "only mentions Hongguo");
  assert.ok((await members("bawang")).includes(genre), "a genre topic takes its tag");

  // The article page names the topics it belongs to.
  const topicsOf = async (id: string) => {
    const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
    return (JSON.parse(res.body) as { topics: Array<{ slug: string }> }).topics.map((t) => t.slug);
  };
  assert.deepEqual(await topicsOf(about), ["kling", "model-releases"]);
  assert.deepEqual(await topicsOf(onlyMention), ["hongguo", "model-releases"]);
  assert.deepEqual(await topicsOf(genre), ["bawang"]);
});

test("an article page says which of its tags are a topic's own", async () => {
  // A genre's tags, and the tag cards show for a company (its subject tag is never shown).
  const id = await report({ at: hoursAgo(3), title: `可灵 支招霸总短剧开场 ${T}`, subjects: ["kling", "hongguo"], tags: ["霸总", "工具/产品", "可灵", "红果", "框架"] });
  const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
  const body = JSON.parse(res.body) as { tags: string[]; tagTopics: Record<string, string>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.tags, ["模型发布", "霸总", "工具/产品", "可灵", "红果", "框架"]);
  assert.deepEqual(body.tagTopics, { "模型发布": "model-releases", 霸总: "bawang", 可灵: "kling", 红果: "hongguo" });
  // The company its title does not name is a topic of the tag, not of the article.
  assert.deepEqual(body.topics.map((t) => t.slug), ["kling", "bawang", "model-releases"]);
});

test("renaming a company topic keeps its old full name usable for search", async () => {
  // 红果的旧全名与主题名都能搜到以它为主体的报道。
  const id = await report({at: hoursAgo(2), title: `红果短剧调整分账 ${T}`, subjects: ['hongguo'], selected: false});
  for (const query of ['红果短剧', '红果免费短剧']) {
    const res = await app.inject({method: 'GET', url: `/api/site/pool?q=${encodeURIComponent(query)}`});
    assert.equal(res.statusCode, 200);
    assert.ok(ids(JSON.parse(res.body).items).includes(id), 'full company names must still find subject-tagged reports');
  }
});

test("a story page names the topics of its reports", async () => {
  const launch = await story(`霸总短剧 V2 上线 ${T}`);
  await report({ source: OFFICIAL, at: hoursAgo(26), title: `霸总短剧 V2 上线 ${T}`, tags: ["霸总"], fact: await fact(launch.id, "上线 V2") });
  assert.deepEqual(await topicsOfStory(launch.id), [{ slug: "bawang", name: "霸总" }, { slug: "model-releases", name: "模型发布" }]);
});

test("withdrawn articles stay out of lists and counts", async () => {
  const kept = await report({ at: hoursAgo(5), title: `ReelShort 新剧上线 ${T}`, subjects: ["reelshort"] });
  const withdrawn = await report({ at: hoursAgo(4), title: `ReelShort 撤回的消息 ${T}`, subjects: ["reelshort"] });
  await sql`UPDATE publications SET visibility = 'withdrawn' WHERE article_id = ${withdrawn}`;

  const data = await page("reelshort");
  assert.deepEqual(ids(data.items), [kept]);
  assert.equal(data.topic.total, 1);
  const summary = (await listTopicSummaries()).topics.find((t) => t.slug === "reelshort")!;
  assert.equal(summary.latest?.title, `ReelShort 新剧上线 ${T}`, "the index shows the newest public article");
});

test("every topic has a page; unknown topics and pages past the end have none", async () => {
  const empty = await page("jimeng");
  assert.equal(empty.topic.indexable, false, "a topic without content is not indexed");
  assert.deepEqual(empty.items, []);
  assert.equal(await loadTopicPage("not-a-topic", 1, new Date()), null);
  assert.equal(await loadTopicPage("jimeng", 2, new Date()), null);
  const index = await app.inject({ method: "GET", url: "/api/site/topics" });
  const body = JSON.parse(index.body) as { groups: Array<{ key: string }>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.groups.map((g) => g.key), ["company", "field", "genre"]);
  assert.deepEqual(body.topics.map((t) => t.slug).sort(), TOPICS.map((t) => t.slug).sort(), "the index lists every topic");
});