// 榜单页实机体检：图片是否真加载、有无横向溢出、文字截断、版面结构
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const [name, vp] of [
    ["desktop", { width: 1280, height: 1000 }],
    ["mobile", { width: 390, height: 844, isMobile: true, hasTouch: true }],
    ["narrow", { width: 320, height: 800, isMobile: true }],
  ]) {
    const page = await browser.newPage({ viewport: vp });
    const failed = [];
    page.on("requestfailed", (r) => failed.push(r.url()));
    page.on("response", (r) => {
      if (r.status() >= 400 && r.url().includes("/rank/")) failed.push(`${r.status()} ${r.url()}`);
    });

    // 榜单页
    await page.goto("http://127.0.0.1:3000/rank", { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const list = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll("img")].map((i) => ({
        src: i.getAttribute("src"),
        natural: i.naturalWidth,
        w: Math.round(i.getBoundingClientRect().width),
        h: Math.round(i.getBoundingClientRect().height),
      }));
      const de = document.documentElement;
      const overflow = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1);
        })
        .slice(0, 6)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 34)} right=${Math.round(el.getBoundingClientRect().right)}`);
      return {
        hasHScroll: de.scrollWidth > de.clientWidth + 1,
        scrollW: de.scrollWidth,
        clientW: de.clientWidth,
        imgCount: imgs.length,
        imgLoaded: imgs.filter((i) => i.natural > 0).length,
        imgBroken: imgs.filter((i) => i.natural === 0).map((i) => i.src),
        firstImg: imgs[0],
        overflow,
        items: document.querySelectorAll("article").length,
      };
    });

    // 单剧详情页
    const firstLink = await page.evaluate(() => {
      const a = document.querySelector('a[href^="/rank/"]');
      return a ? a.getAttribute("href") : null;
    });
    let detail = null;
    if (firstLink) {
      await page.goto(`http://127.0.0.1:3000${firstLink}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      detail = await page.evaluate(() => {
        const de = document.documentElement;
        const imgs = [...document.querySelectorAll("img")];
        return {
          url: location.pathname,
          hasHScroll: de.scrollWidth > de.clientWidth + 1,
          title: document.querySelector("h1")?.textContent?.trim(),
          imgLoaded: imgs.filter((i) => i.naturalWidth > 0).length,
          imgTotal: imgs.length,
          sections: [...document.querySelectorAll("h2")].map((h) => h.textContent.trim()),
          hasVerdict: Boolean(document.querySelector('[class*="border-hot"]')),
        };
      });
    }
    out[name] = { list, detail, failed: failed.slice(0, 6) };
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})();