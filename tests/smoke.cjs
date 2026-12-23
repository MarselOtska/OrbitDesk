const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      const page = await b.newPage({ viewport: { width, height } });
      page.on("pageerror", console.error);
      await page.goto("file://" + process.cwd() + "/index.html");
      await page.fill(
        "textarea",
        "Evening walk\n\nTake the ridge trail before sunset.",
      );
      await page.reload();
      assert((await page.inputValue("textarea")).includes("walk"));
      await page.screenshot({
        path: "orbit" + width + ".jpg",
        quality: 92,
        fullPage: true,
      });
      await page.click("#scene");
      await page.click("#play");
      await page.waitForSelector(".playing");
      await page.click("#split");
      assert.equal(await page.locator(".eye section").count(), 6);
      await page.click("#return");
      await page.click("nav button:first-child");
      assert(await page.isHidden("#clock"));
      console.log(width, "passed");
    }
  } finally {
    await b.close();
  }
})();
