// 一次性截图脚本：看走势页实际渲染效果（桌面 + 移动 + 展开依据）
const { chromium } = require("playwright");

(async () => {
  const out = process.argv[2] || ".";
  const browser = await chromium.launch();

  // 桌面：首屏
  let page = await browser.newPage({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 2 });
  await page.goto("http://127.0.0.1:3000/trends", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/d-sk.png`, fullPage: false });

  // 桌面：展开全部「看依据」
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/d-open.png`, fullPage: true });
  await page.close();

  // 移动：首屏 + 展开
  page = await browser.newPage({ viewport: { width: 390, height: 1400 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto("http://127.0.0.1:3000/trends", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/m-sk.png`, fullPage: false });
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/m-open.png`, fullPage: true });
  await page.close();

  await browser.close();
  console.log("ok");
})();