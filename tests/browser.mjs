import { checkAttribution } from "./attribution.mjs";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 860 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(process.env.APP_URL || "http://127.0.0.1:3000");
    await page.waitForTimeout(650);
    const btn = (name) => page.getByRole("button", { name }).first().click();
    async function shot(n) {
      if (!(await page.evaluate(() => !!window.axe)))
        await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      await page.mouse.move(0, 0);
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => [
          v.id,
          v.nodes.slice(0, 4).map((node) => node.target),
        ]),
      );
      console.log(
        width,
        "screen",
        n,
        "axe violations",
        JSON.stringify(violations),
      );
      assert.deepEqual(violations, []);
      assert.equal(await page.locator('[aria-current="step"]').count(), 1);
      if (width === 375) {
        const short = await page
          .locator("button:visible, select:visible, .tick")
          .evaluateAll((els) =>
            els
              .filter((el) => el.getBoundingClientRect().height < 44)
              .map((el) => el.className),
          );
        assert.deepEqual(short, []);
      }

      await page.waitForTimeout(160);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.SHOTS)
        await page.screenshot({
          path: process.env.SHOTS + "/" + width + "-" + n + ".png",
          fullPage: true,
        });
    }
    await shot(0);
    await btn("Bakery website");
    if (process.env.CHECK_AI === "1")
      await page.route("**/api/analyze", (r) => {
        const start = r.request().postDataJSON().text.indexOf("contact form");
        return r.fulfill({
          status: 200,
          json: {
            ok: true,
            contract: "1.0",
            mode: "ai",
            template: "Website",
            notices: [],
            decisions: [],
            questions: [],
            passages: [],
            rejected: [
              { value: "Unverified extra", reason: "Quote not in the message" },
            ],
            findings: [
              {
                id: "f1",
                decision: "features",
                kind: "requirement",
                value: "Contact form",
                replaces: null,
                span: { start, end: start + 12 },
                quote: "contact form",
                reason: "",
                status: "Confirmed",
              },
            ],
          },
        });
      });
    if (process.env.CHECK_AI === "1") {
      const input = page.locator("#message");
      const before = await input.inputValue();
      await page.route(
        "**/api/analyze",
        (r) =>
          r.fulfill({
            status: 504,
            json: {
              ok: false,
              error: { code: "timeout", message: "Timed out. Please retry." },
            },
          }),
        { times: 1 },
      );
      await btn("Analyse request");
      await page.getByRole("alert").filter({ hasText: "Timed out" }).waitFor();
      assert.equal(await input.inputValue(), before);
      assert.equal(await page.locator(".finding").count(), 0);
      assert(
        await page.getByRole("button", { name: "Keyword help" }).isEnabled(),
      );
      await btn("Retry");
    } else await btn("Keyword help");
    await page.getByText("Original request").waitFor();
    if (process.env.CHECK_AI === "1") {
      await page.getByText(/Checked by AI and our rules/).waitFor();
      await page.getByText(/Unverified extra/).waitFor();
    } else
      await page.getByText(/Keyword help only. Nothing is confirmed/).waitFor();
    assert.equal(
      await page.evaluate(() => document.activeElement.tagName),
      "H1",
    );
    assert(
      (
        await page.locator('[aria-live="polite"]').first().textContent()
      ).includes("finding"),
    );
    await shot(1);
    await page.getByText(/blockers? open/).waitFor();
    assert.equal(await page.locator(".legend span").count(), 3);
    const style = await page
      .locator(".source ." + (process.env.CHECK_AI === "1" ? "solid" : "wavy"))
      .first()
      .evaluate((el) => getComputedStyle(el).textDecorationStyle);
    assert.equal(style, process.env.CHECK_AI === "1" ? "solid" : "wavy");
    if (process.env.CHECK_AI !== "1")
      assert.equal(
        await page
          .locator(".source .unused")
          .first()
          .evaluate((el) => getComputedStyle(el).textDecorationStyle),
        "dotted",
      );

    const target = page
      .locator(".finding .row")
      .filter({ hasText: /contact form/i })
      .first();
    await target.focus();
    await target.press("Enter");
    assert.equal(await target.getAttribute("aria-pressed"), "true");
    if (width === 375)
      assert(
        await target.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return b.bottom > 0 && b.top < innerHeight;
        }),
      );
    await btn(/contact form/i);
    assert.equal(await page.locator("mark").textContent(), "contact form");
    await btn("Edit brief");
    const editor = page.getByLabel("Deliverables line 1", { exact: true });
    if (process.env.CHECK_AI !== "1") {
      assert.equal(await page.getByRole("checkbox").count(), 0);
      await btn("Add line · Deliverables");
      await editor.fill("contact form");
    }
    assert.equal(await editor.inputValue(), "contact form");
    const origin =
      process.env.CHECK_AI === "1" ? "Client's words" : "Added by you";
    await page.getByText(origin, { exact: true }).first().waitFor();
    await page.getByRole("checkbox", { name: "contact form" }).check();
    await page
      .getByText(origin + " · Checked by you", { exact: true })
      .waitFor();
    await editor.fill("Revised brief");
    const exported =
      "☑ Revised brief [" +
      (process.env.CHECK_AI === "1" ? "Edited by you" : "Added by you") +
      " · Checked by you]";
    await btn("Add line · Deliverables");
    await page
      .getByLabel("Deliverables line 2", { exact: true })
      .fill("Online store");
    await page.getByRole("checkbox", { name: "Online store" }).check();
    const added = "☑ Online store [Added by you · Checked by you]";
    await page.emulateMedia({ media: "print" });
    assert(await page.locator(".printout").isVisible());
    assert(!(await page.locator("main").isVisible()));
    assert((await page.locator(".printout").innerText()).includes(exported));
    assert((await page.locator(".printout").innerText()).includes(added));
    await page.emulateMedia({ media: "screen" });
    if (!process.env.APP_URL?.startsWith("file:")) {
      await page
        .context()
        .grantPermissions(["clipboard-read", "clipboard-write"]);
      await btn("Copy all");
      assert(
        (await page.evaluate(() => navigator.clipboard.readText())).includes(
          added,
        ),
      );
      assert(
        (await page.evaluate(() => navigator.clipboard.readText())).includes(
          exported,
        ),
      );
    }
    await shot(2);
    const d = page.waitForEvent("download");
    await btn("Save .txt");
    assert.equal((await d).suggestedFilename(), "Project-brief.txt");
    const saved = await readFile(await (await d).path(), "utf8");
    assert(saved.includes(exported) && saved.includes(added));
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("briefready:v1")),
      null,
    );
    await page.goBack();
    await page.getByText("Your additions").waitFor();
    await page.getByText("Online store", { exact: true }).waitFor();
    await page.getByText("Original request").waitFor();
    await page.goForward();
    assert.equal(await editor.inputValue(), "Revised brief");
    assert.equal(
      await page.evaluate(
        () =>
          !window.dispatchEvent(
            new Event("beforeunload", { cancelable: true }),
          ),
      ),
      true,
    );
    await btn("Review evidence");
    await btn("Edit brief");
    assert.equal(await editor.inputValue(), "Revised brief");
    await btn("Review evidence");
    await btn("Edit request");
    const input = page.locator("#message");
    await input.fill("Private email. Build a website.");
    await input.focus();
    await input.press("Home");
    await page.keyboard.down("Shift");
    for (let i = 0; i < 7; i++) await input.press("ArrowRight");
    await page.keyboard.up("Shift");
    await btn("Redact selection");
    assert((await input.inputValue()).startsWith("███████"));
    await btn("Undo");
    assert((await input.inputValue()).startsWith("Private"));
    if (process.env.CHECK_AI === "1") {
      page.once("dialog", (d) => d.accept());
      await page.reload();
      await page.waitForTimeout(500);
      await input.fill("Secret. A website.");
      await input.press("Home");
      for (let i = 0; i < 6; i++) await input.press("Shift+ArrowRight");
      await btn("Redact selection");
      let request;
      await page.route("**/api/analyze", (r) => {
        request = r.request().postDataJSON();
        return r.fulfill({ status: 502, json: { error: "failed" } });
      });
      await btn("Analyse request");
      await page
        .getByRole("alert")
        .filter({ hasText: "Your request is still here" })
        .waitFor();
      assert.equal(await input.inputValue(), "██████. A website.");
      assert(await page.getByRole("button", { name: "Retry" }).isVisible());
      assert.equal(await page.getByText("Original request").count(), 0);
      assert.equal(request.text, "██████. A website.");
      for (const code of [
        "not_configured",
        "invalid_input",
        "rate_limited",
        "busy",
        "timeout",
        "bad_output",
        "context_failed",
      ]) {
        await page.route(
          "**/api/analyze",
          (route) =>
            route.fulfill({
              status: 502,
              json: {
                ok: false,
                contract: "1.0",
                error: { code, message: "Message for " + code, retry: true },
              },
            }),
          { times: 1 },
        );
        await btn("Retry");
        await page
          .getByRole("alert")
          .filter({ hasText: "Message for " + code })
          .waitFor();
        assert.equal(await input.inputValue(), "██████. A website.");
      }
      await btn("Keyword help");
      await page.getByText("Original request").waitFor();
      page.once("dialog", (d) => d.accept());
      await btn("Keep a copy in this tab");
      await page.waitForFunction(
        () => !!sessionStorage.getItem("briefready:v1"),
      );
      const copy = await page.evaluate(() =>
        sessionStorage.getItem("briefready:v1"),
      );
      assert(copy.includes("██████. A website.") && !copy.includes("Secret"));
    }
    page.once("dialog", (d) => d.accept());
    await btn("New brief");
    await input.fill("Build a website. Meet our team in Pune.");
    await btn("Keyword help");
    await page.getByText(/Partly quoted sentences/).click();
    const sentence = page
      .locator(".sentence")
      .filter({ hasText: "Build a website." });
    assert(
      (await sentence.locator(".unused").first().textContent()).includes(
        "Build a",
      ),
    );
    await sentence.click();
    assert.equal(
      await page.locator(".source mark").textContent(),
      "Build a website.",
    );
    const card = page.locator(".finding").first();
    await card.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Finding wording").fill("A shop");
    await card.getByRole("button", { name: "Done" }).click();
    await card.getByRole("combobox").selectOption("Not included");
    await page.getByRole("heading", { name: "Not included · 1" }).waitFor();
    await card.getByText(/Edited by you · Label set by you/).waitFor();
    await card.getByRole("button", { name: "Remove" }).click();
    await page.getByText("Not reviewed yet · 2", { exact: true }).waitFor();
    await btn("Mark read");
    await page.getByText("Reviewed by you · 1").waitFor();
    await btn("Dismiss");
    await page.getByText("Dismissed · 1").waitFor();
    await btn("Reopen");
    await btn("Use it");
    await page.getByText("Referenced · 1").waitFor();
    await btn("Edit brief");
    assert.equal(
      await page
        .getByLabel("To be confirmed line 1", { exact: true })
        .inputValue(),
      "Build a website.",
    );
    page.once("dialog", (d) => d.accept());
    await btn("New brief");
    const dialogs = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      return d.accept();
    });
    await btn("Bakery website");
    await btn("Keyword help");
    await btn("Edit request");
    await btn("Brand identity");
    await btn("Keyword help");
    await btn("Edit brief");
    assert.deepEqual(dialogs, []);
    await page
      .getByLabel("Client questions", { exact: true })
      .fill("How many revisions?");
    await btn("Review evidence");
    await btn("Edit request");
    await btn("Keyword help");
    assert.match(dialogs[0], /Replace your edited draft/);
    await btn("Edit brief");
    await page
      .getByLabel("Client questions", { exact: true })
      .fill("Keep this question");
    await btn("Keep a copy in this tab");
    await page.getByText("Tab copy on", { exact: false }).first().waitFor();
    await page.reload();
    await page.getByText("Return to review").waitFor();
    await btn("Return to review");
    await btn("Edit brief");
    assert.equal(
      await page.getByLabel("Client questions", { exact: true }).inputValue(),
      "Keep this question",
    );
    await btn("New brief");
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("briefready:v1")),
      null,
    );
    assert.deepEqual(errors, []);
    if (!process.env.APP_URL?.startsWith("file:"))
      await checkAttribution(browser, width);
    console.log("Passed at " + width + "px");
  }
} finally {
  await browser.close();
}
