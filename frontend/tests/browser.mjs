// Run python run.py from the project root. Never use provider keys for screenshots.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const sizes = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [320, 640],
];
const out = "dist/previews";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel:
    process.env.CHROME_CHANNEL ||
    (process.platform === "win32" ? "msedge" : "chrome"),
});
try {
  for (const [width, height] of sizes) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const showNav = async () => {
      if (width < 800) await button("Open navigation").click();
    };
    async function capture(name) {
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            "main, .workspace-scroll, .intro, .topbar, .composer, .thread, .activity, .docs-panel, .sidebar",
          ),
        )
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className || el.tagName),
      );
      assert.deepEqual(
        overflow,
        [],
        name + " at " + width + "px overflowed in " + overflow.join(", "),
      );
      await page.screenshot({ path: out + "/" + name + "-" + width + ".png" });
    }
    await page.goto("http://127.0.0.1:8001");
    await page.locator(".connection.local").waitFor();
    await capture("home");
    await page.keyboard.press("/");
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "editor",
    );
    await page.locator(".technology select").selectOption("git");
    await page.locator(".suggestions button").first().click();
    await page.locator(".markdown .reference").first().click();
    await page.locator(".source-card").first().waitFor();
    await capture("sources");
    await page.keyboard.press("Escape");
    await page.locator(".docs-panel").waitFor({ state: "hidden" });
    await page.reload();
    await page.locator(".sources-link").waitFor();
    await page.locator("#editor").fill("How does that affect the rebase?");
    const followUp = page.waitForRequest("**/api/ask");
    await page.locator("#editor").press("Enter");
    assert.equal((await followUp).postDataJSON().history.length, 1);
    await page.locator(".sources-link").nth(1).waitFor();
    await showNav();
    await button("Dark mode").click();
    await button("Practice").click();
    await capture("practice");
    await button("Get exercise").click();
    await page.locator(".review-editor textarea").fill("git rebase main");
    await button("Review solution").click();
    await button("Copy code").waitFor();
    await capture("review");
    await showNav();
    await button("Interview").click();
    await capture("interview");
    await button("Start interview").click();
    await page
      .locator(".review-editor textarea")
      .fill("Rebase replays commits on another base.");
    await button("Review answer").click();
    await button("New interview").waitFor();
    await page.locator(".sources-link").nth(1).waitFor();
    assert.deepEqual(errors, []);
    console.log("Checked", width, height);
    await page.close();
  }
} finally {
  await browser.close();
}
