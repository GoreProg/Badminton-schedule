const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright-core");

(async () => {
    const safari = process.env.ENGINE === "webkit";
    const browser = safari ? await webkit.launch() : await chromium.launch({channel: "chrome"});
    try {
        const page = await browser.newPage({
            ...devices[safari ? "iPhone 13" : "Pixel 5"],
            reducedMotion: "no-preference",
            colorScheme: "light"
        });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        page.setDefaultTimeout(7500);
        await page.goto(process.env.SITE_URL || "http://127.0.0.1:8000/");
        await page.evaluate(() => document.fonts.ready);
        await page.locator("#stage.ready").waitFor();
        const tap = selector => page.locator(selector).tap();
        const checkFit = async selector => {
            const issues = await page.evaluate(selector => {
                const controls = [...document.querySelectorAll("button,input,select")];
                const issues = controls.filter(node => node.offsetWidth &&
                    (node.offsetHeight < 44 || node.offsetWidth < 44)).map(n => n.outerHTML.slice(0,80));
                if (document.documentElement.scrollWidth > innerWidth) issues.push("horizontal scroll");
                const box = document.querySelector(selector).getBoundingClientRect();
                if (box.top < 0 || box.bottom > innerHeight + 1) issues.push([selector,box.top,box.bottom,innerHeight]);
                return issues;
            }, selector);
            assert.deepEqual(issues, [], JSON.stringify(page.viewportSize()) + JSON.stringify(issues));
        };
        for (const [width, height] of [[320,568],[360,640],[375,667],[390,664],[412,780],[430,800],[568,320],[667,375],[844,390]]) {
            await page.setViewportSize({width,height});
            await checkFit("#step1 .primary");
        }
        await page.setViewportSize({width:360,height:640});
        await tap("#pause");
        await tap("#detail");
        assert.equal(await page.locator("#detail").getAttribute("aria-pressed"),"true");
        await tap("#detail");
        await tap("#pause");
        await tap("#more");
        await tap("#more");
        assert.equal(await page.locator("#playerCount").inputValue(), "14");
        await tap("#step1 .primary");
        await checkFit("#step2 .primary");
        assert.ok(!await page.locator("#stage").isVisible());
        const names = page.locator(".player-name");
        const first = names.first();
        await first.tap();
        await first.fill("Анна");
        await first.press("Enter");
        assert.ok(await names.nth(1).evaluate(node => node === document.activeElement));
        await names.nth(1).fill("Лена");
        await names.last().fill("анна");
        await tap("#step2 .primary");
        assert.equal(await names.last().getAttribute("aria-invalid"), "true");
        await names.last().fill("Ирина");
        await page.locator("#playersContainer select").last().selectOption("5");
        await names.last().press("Enter");
        await checkFit("#step3 .primary");
        await tap("#step3 .secondary");
        assert.equal(await first.inputValue(), "Анна");
        assert.equal(await names.last().inputValue(), "Ирина");
        await tap("#step2 .primary");
        await page.locator("#gameCount").fill("15");
        await tap("#step3 .primary");
        await page.locator("#stats").waitFor();
        const pairs = await page.locator(".team").evaluateAll(teams =>
            teams.map(team => [...team.children].map(node => node.textContent).sort().join("|")));
        assert.equal(pairs.length, 90);
        assert.equal(new Set(pairs).size, 90);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await checkFit("#results .primary");
        await tap("#results .primary");
        await page.getByText("Расписание скопировано.", {exact:true}).waitFor();
        await tap("#results .secondary");
        await checkFit("#step1 .primary");
        assert.deepEqual(errors, []);
        console.log("Mobile touch tests passed",safari ? "WebKit" : "Chrome", "9 sizes, 14 players, 90 distinct partnerships.");
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
