// 准确体检：等所有懒加载图片真正完成后再统计，避免把「还在加载」误判为「裂图」
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto("http://127.0.0.1:3000/rank", { waitUntil: "networkidle" });

  // 逐个滚动到底，触发所有懒加载，再等图片解码完成
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForTimeout(1500);

  const res = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll("img")];
    // 等所有图 decode 完成（有超时兜底）
    await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
    return {
      total: imgs.length,
      loaded: imgs.filter((i) => i.naturalWidth > 0).length,
      broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src")),
      sample: imgs.slice(0, 3).map((i) => ({ src: i.getAttribute("src"), natural: i.naturalWidth, w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height) })),
    };
  });
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();