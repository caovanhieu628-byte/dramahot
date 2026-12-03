// 热议榜实机体检：布局、横向溢出、拆解展开、详情页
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
      if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    });

    await page.goto(process.env.BUZZ_URL || "http://127.0.0.1:3000/buzz?board=hot&kind=real", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const list = await page.evaluate(() => {
      const de = document.documentElement;
      const overflow = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1);
        })
        .slice(0, 6)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 30)} right=${Math.round(el.getBoundingClientRect().right)}`);
      return {
        hasHScroll: de.scrollWidth > de.clientWidth + 1,
        scrollW: de.scrollWidth, clientW: de.clientWidth,
        sections: [...document.querySelectorAll("h2")].map((h) => h.textContent.trim()),
        items: document.querySelectorAll("article").length,
        withVerdict: document.querySelectorAll("article p.border-l-2").length,
        overflow,
      };
    });

    const firstLink = await page.evaluate(() => document.querySelector('a[href^="/buzz/"]')?.getAttribute("href") ?? null);
    let detail = null;
    if (firstLink) {
      await page.goto(`http://127.0.0.1:3000${firstLink}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
      detail = await page.evaluate(() => {
        const de = document.documentElement;
        return {
          url: location.pathname,
          hasHScroll: de.scrollWidth > de.clientWidth + 1,
          h1: document.querySelector("h1")?.textContent?.trim(),
          sections: [...document.querySelectorAll("h2")].map((h) => h.textContent.trim()),
          reports: document.querySelectorAll('a[target="_blank"]').length,
        };
      });
    }
    out[name] = { list, detail, failed: [...new Set(failed)].slice(0, 4) };
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})();