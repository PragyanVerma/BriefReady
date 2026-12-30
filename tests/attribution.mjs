import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

// Controlled v1 responses exercise the renderer without a provider or paid calls.
function fixture(text, rows) {
  const findings = rows.map(([quote, decision, status = "Confirmed"], i) => {
    const start = text.indexOf(quote);
    assert(start >= 0);
    return {
      id: "f" + i,
      decision,
      quote,
      value: quote,
      span: { start, end: start + quote.length },
      status: status === "Unclear" ? status : "Confirmed",
      kind: status === "Excluded" ? "exclusion" : "requirement",
      reason: status === "Unclear" ? "Tentative" : "",
      replaces: null,
    };
  });
  const passages = [...text.matchAll(/[^.]+\./g)].map((match, i) => {
    const start = match.index + match[0].search(/\S/),
      end = match.index + match[0].length;
    return {
      id: "p" + i,
      span: { start, end },
      state: findings.some((f) => f.span.start >= start && f.span.end <= end)
        ? "Referenced"
        : "Not reviewed yet",
      flag: "",
    };
  });
  return {
    ok: true,
    contract: "1.0",
    mode: "ai",
    template: "Website",
    findings,
    passages,
    questions: [],
    decisions: [],
    notices: [],
    rejected: [],
  };
}

export async function checkAttribution(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 860 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  const phrase = "My brother suggested adding an online store.";
  const message =
    "Private. We need a bakery website. " +
    phrase +
    " Add a gallery and search. Maybe ordering. No ads.";
  const staff = "No login for customers, only for staff.";
  const mixed = "Build a website for our local charity. We meet on Fridays.";
  await page.route("**/api/analyze", (route) => {
    const { text } = route.request().postDataJSON();
    if (text !== staff && text !== mixed)
      assert.equal(text, message.replace("Private", "███████"));
    const rows =
      text === staff
        ? [
            ["No login for customers", "features", "Excluded"],
            ["only for staff", "features"],
          ]
        : text === mixed
          ? [["website", "type"]]
          : [
              ["bakery website", "type"],
              ["gallery", "features"],
              ["search", "features"],
              ["Maybe ordering", "features", "Unclear"],
              ["No ads", "features", "Excluded"],
            ];
    return route.fulfill({ json: fixture(text, rows) });
  });
  await page.goto(process.env.APP_URL || "http://127.0.0.1:3000");
  await page.waitForTimeout(600);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const card = (quote) =>
    page.locator(".finding").filter({ hasText: "“" + quote + "”" });
  const choice = (quote) => card(quote).getByRole("combobox");
  const line = (name) => page.getByLabel(name, { exact: true });
  const passage = (quote) =>
    page.locator(".passage").filter({ hasText: quote });
  const use = (quote) =>
    passage(quote).getByRole("button", { name: "Use it" }).click();
  const input = page.locator("#message");
  const reset = async () => {
    page.once("dialog", (d) => d.accept());
    await click("New brief");
    await input.waitFor();
  };
  const copy = async (name) => {
    await click(name);
    await page
      .getByRole("button", { name: "Copied", exact: true })
      .first()
      .waitFor();
    return page.evaluate(() => navigator.clipboard.readText());
  };
  const marked = async (quote, labels) => {
    const c = card(quote);
    assert.equal(await c.locator("small").first().innerText(), labels);
    await c.locator("button.row").click();
    assert.equal(await page.locator(".source mark").textContent(), quote);
  };
  await input.fill(message);
  await input.press("Control+Home");
  for (let i = 0; i < 7; i++) await input.press("Shift+ArrowRight");
  await click("Redact selection");
  await click("Analyse request");
  await use(phrase);
  await marked(phrase, "Added by you");
  assert.equal(await choice(phrase).inputValue(), "Unclear");
  assert.equal(await card(phrase).count(), 1);
  await card(phrase).getByRole("button", { name: "Remove" }).click();
  await passage(phrase).getByText("Not reviewed yet").waitFor();
  await use(phrase);
  assert.equal(await card(phrase).count(), 1);
  await click("Edit brief");
  assert.equal(await line("To be confirmed line 2").inputValue(), phrase);
  await line("To be confirmed line 2").fill("Consider an online shop");
  await line("Deliverables line 1").fill("Product gallery");
  await line("Client questions").fill("Who supplies product photos?");
  await click("Add line · Deliverables");
  await line("Deliverables line 3").fill("Hosting handover");
  const checkbox = (name) => page.getByRole("checkbox", { name, exact: true });
  await checkbox("Hosting handover").check();
  await page.goBack();
  await marked("gallery", "Edited by you");
  await marked(phrase, "Added by you · Edited by you");
  await choice("Maybe ordering").selectOption("Confirmed");
  await choice("search").selectOption("Not included");
  await marked("Maybe ordering", "Client's words · Label set by you");
  await marked("search", "Client's words · Label set by you");
  assert(
    (await choice("No ads")
      .locator("option")
      .filter({ hasText: "Confirmed" })
      .count()) === 0 ||
      (await choice("No ads")
        .locator("option")
        .filter({ hasText: "Confirmed" })
        .isDisabled()),
  );
  await page.goForward();
  await checkbox("Maybe ordering").check();
  assert.equal(
    await line("Deliverables line 1").inputValue(),
    "Product gallery",
  );
  assert.equal(
    await line("Client questions").inputValue(),
    "Who supplies product photos?",
  );
  assert.equal(await checkbox("search").count(), 0);
  assert.equal(await checkbox("No ads").count(), 0);
  await line("Deliverables line 2").fill("Ordering");
  await line("Deliverables line 2").fill("Maybe ordering");
  await page
    .getByText("Client's words · Label set by you · Checked by you", {
      exact: true,
    })
    .waitFor();
  page.once("dialog", (d) => d.dismiss());
  await click("Keep a copy in this tab");
  const stored = () =>
    page.evaluate(() => sessionStorage.getItem("briefready:v1"));
  assert.equal(await stored(), null);
  page.once("dialog", (d) => d.accept());
  await click("Keep a copy in this tab");
  await page.waitForFunction(() => !!sessionStorage.getItem("briefready:v1"));
  assert(!(await stored()).includes("Private"));
  const before = await copy("Copy all");
  page.once("dialog", (d) => d.accept());
  await page.reload();
  await click("Return to review");
  await marked(phrase, "Added by you · Edited by you");
  await marked(
    "Maybe ordering",
    "Client's words · Label set by you · Checked by you",
  );
  await marked("search", "Client's words · Label set by you");
  await marked("gallery", "Edited by you");
  await page
    .getByText("Deliverables · Added by you · Checked by you", { exact: true })
    .waitFor();
  assert((await page.locator(".source").textContent()).startsWith("███████."));
  await click("Edit brief");
  assert(await checkbox("Hosting handover").isChecked());
  assert(await checkbox("Maybe ordering").isChecked());
  await page
    .getByText("Original · “" + phrase + "”", { exact: true })
    .waitFor();
  const brief = await copy("Copy brief");
  const all = await copy("Copy all");
  assert.equal(all, before);
  assert.equal(
    all,
    brief + "\n\nCLIENT QUESTIONS\nWho supplies product photos?",
  );
  assert(!all.includes("Private"));
  assert(!all.includes("Consider an online shop [Client"));
  assert.equal(all.split("Consider an online shop").length, 2);
  const expected = [
    "☐ Product gallery [Edited by you]",
    "☑ Hosting handover [Added by you · Checked by you]",
    "☑ Maybe ordering [Client's words · Label set by you · Checked by you]",
    "NOT INCLUDED",
    "• search [Client's words · Label set by you]",
    "• No ads [Client's words]",
    "TO BE CONFIRMED",
    "• Consider an online shop [Added by you · Edited by you]",
    "Who supplies product photos?",
  ];
  let pos = -1;
  for (const s of expected) {
    assert(all.includes(s), s);
    if (s.startsWith("☑") || s.startsWith("☐"))
      assert(all.indexOf(s) < all.indexOf("NOT INCLUDED"));
    else {
      assert(all.indexOf(s) > pos);
      pos = all.indexOf(s);
    }
  }
  const download = page.waitForEvent("download");
  await click("Save .txt");
  assert.equal(await readFile(await (await download).path(), "utf8"), all);
  await page.emulateMedia({ media: "print" });
  const print = await page.locator(".printout").innerText();
  assert(!print.includes("Private"));
  for (const s of expected) assert(print.includes(s), s);
  if (process.env.CHECK_PDF === "1") {
    const pdf = await page.pdf({ format: "A4" });
    const out = execFileSync("pdftotext", ["-", "-"], {
      input: pdf,
      encoding: "utf8",
    }).replace(/\s+/g, " ");
    assert(!out.includes("Private"));
    for (const s of expected)
      assert(out.includes(s.replace(/^• /, "")), s + " absent from PDF");
    console.log("Verified PDF text at", width);
  }
  await page.emulateMedia({ media: "screen" });
  await reset();
  assert.equal(await stored(), null);
  await input.fill(staff);
  await click("Analyse request");
  await marked("only for staff", "Combined from client wording");
  await click("Edit brief");
  assert.equal(
    await line("Deliverables line 1").inputValue(),
    "login only for staff",
  );
  const staffText = await copy("Copy brief");
  assert(
    staffText.includes("login only for staff [Combined from client wording]"),
  );
  assert(staffText.includes("No login for customers [Client's words]"));
  await reset();
  await input.fill(mixed);
  await click("Analyse request");
  await page.getByText(/Partly quoted sentences/).click();
  await click("Review whole passage");
  await use("Build a website");
  await page.locator(".source .solid").filter({ hasText: "website" }).waitFor();
  await card("Build a website for our local charity.")
    .getByRole("button", { name: "Remove" })
    .click();
  await marked("website", "Client's words");
  assert.equal(await passage("We meet on Fridays.").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Verified attribution, recovery and exports at", width);
  await page.close();
}
