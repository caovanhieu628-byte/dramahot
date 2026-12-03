// 实机体检：量元素边界、查图片是否真加载、找横向溢出与文字截断
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const report = {};

  for (const [name, vp] of [
    ["desktop", { width: 1280, height: 900 }],
    ["mobile", { width: 390, height: 844, isMobile: true, hasTouch: true }],
    ["narrow", { width: 320, height: 800, isMobile: true }],
  ]) {
    const page = await browser.newPage({ viewport: vp });
    const failed = [];
    page.on("requestfailed", (r) => failed.push(r.url()));
    await page.goto("http://127.0.0.1:3000/trends", { waitUntil: "networkidle" });
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    await page.waitForTimeout(500);

    const info = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll("img")].map((i) => ({
        src: i.getAttribute("src"),
        natural: i.naturalWidth,
        rendered: Math.round(i.getBoundingClientRect().width),
        h: Math.round(i.getBoundingClientRect().height),
      }));
      const de = document.documentElement;
      // 横向溢出元素
      const overflow = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > de.clientWidth + 1 || r.left < -1);
        })
        .slice(0, 8)
        .map((el) => `${el.tagName}.${(el.className || "").toString().slice(0, 40)} → right=${Math.round(el.getBoundingClientRect().right)}`);
      // 文字被截断（scrollWidth 明显大于 clientWidth 且 overflow hidden）
      const clipped = [...document.querySelectorAll("h1,h2,h3,p,span,figcaption")]
        .filter((el) => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible")
        .slice(0, 8)
        .map((el) => `${el.tagName}"${(el.textContent || "").trim().slice(0, 24)}" sw=${el.scrollWidth} cw=${el.clientWidth}`);
      return {
        docScrollW: de.scrollWidth,
        clientW: de.clientWidth,
        hasHScroll: de.scrollWidth > de.clientWidth + 1,
        imgs,
        overflow,
        clipped,
        details: document.querySelectorAll("details").length,
        links: [...document.querySelectorAll('a[href^="http"]')].map((a) => a.href).filter((u) => !u.includes("127.0.0.1") && !u.includes("localhost")),
      };
    });
    report[name] = { ...info, failed };
    await page.close();
  }

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
})();