const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

(async () => {
    const browser = await chromium.launch({
        channel: "chrome",
        headless: true
    });
    try {
        const context = await browser.newContext({
            viewport: { width: 390, height: 844 },
            reducedMotion: "no-preference", colorScheme: "light",
            permissions: ["clipboard-read", "clipboard-write"]
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const response = await page.goto(process.env.SITE_URL || "http://127.0.0.1:8000/");
        assert.ok(response.ok());
        page.setDefaultTimeout(10000);
        await page.evaluate(() => document.fonts.ready);
        await page.locator('#stage.ready').waitFor();
        const stage = page.locator('#stage');
        const capture = () => stage.screenshot();
        const a = await capture();
        await page.waitForTimeout(300);
        assert.ok(!a.equals(await capture()));
        await page.locator('#pause').click();
        const stopped = await capture();
        await page.waitForTimeout(300);
        assert.ok(stopped.equals(await capture()));
        await page.locator('#detail').click();
        assert.equal(await page.locator('#detail').getAttribute('aria-pressed'),'true');
        assert.ok(!stopped.equals(await capture()));
        await page.locator('#detail').click();
        assert.equal(await page.locator('#detail').getAttribute('aria-pressed'),'false');
        await page.locator('#pause').click();
        console.log('3D playback, pause, macro passed');
        await page.locator('#help').click();
        await page.getByRole("button", {name: "Понятно"}).click();
        await page.locator('#theme').click();
        assert.equal(await page.locator('#theme').getAttribute('aria-pressed'),'true');
        await page.locator('#theme').click();
        for (let n = 12; n > 4; n--) await page.locator("#less").click();
        assert.ok(await page.locator("#less").isDisabled());
        for (let n = 4; n <= 14; n++) {
            assert.equal(await page.locator("#courtCount").textContent(), String(Math.floor(n / 4)));
            assert.equal(await page.locator("#activeCount").textContent(), String(n - n % 4));
            assert.equal(await page.locator("#restCount").textContent(), String(n % 4));
            if(n<14) await page.locator("#more").click();
        }
        assert.ok(await page.locator("#more").isDisabled());
        assert.equal(await page.locator("h1").textContent(), "Расписание пар");
        assert.equal(await page.locator("img").count(), 0);
        assert.doesNotMatch(await page.title(), /\p{Extended_Pictographic}/u);
        await page.locator("#playerCount").fill("4.5");
        await page.locator("#step1").getByRole("button", { name: "Далее" }).click();
        await page.getByRole("status").getByText("Введите целое число от 4 до 14.").waitFor();
        await page.locator("#playerCount").fill("7");
        assert.equal(await page.locator("#courtCount").textContent(), "1");
        assert.equal(await page.locator("#activeCount").textContent(), "4");
        assert.equal(await page.locator("#restCount").textContent(), "3");
        await page.locator("#step1").getByRole("button", { name: "Далее" }).click();
        const firstPlayer = page.getByRole("textbox", { name: "Имя игрока 1", exact: true });
        await firstPlayer.fill("Аня в");
        await page.locator("#step2").getByRole("button", { name: "Далее" }).click();
        await page.getByRole("status").getByText("Укажите разные имена игроков", { exact: false }).waitFor();
        await firstPlayer.fill("Имя \u{1F3F8}");
        await page.locator("#step2").getByRole("button", { name: "Далее" }).click();
        await page.getByRole("status").getByText("Удалите смайлики из имён игроков.").waitFor();
        await firstPlayer.fill("<b>Игрок & А</b>");
        await page.getByRole("combobox", { name: "Уровень игрока 1", exact: true }).selectOption("5");
        await page.locator("#step2").getByRole("button", { name: "Далее" }).click();
        const generate = page.getByRole("button", { name: "Сгенерировать расписание" });
        assert.equal(await page.locator("#gameCount").getAttribute("max"), "10");
        await page.locator("#gameCount").fill("11");
        await generate.click();
        await page.getByRole("status").getByText("Введите целое число раундов от 1 до 10.").waitFor();
        await page.locator("#gameCount").fill("10");
        await page.locator("#balanceType").selectOption("competitive");
        await generate.click();
        assert.equal(await page.locator(".game-card").count(), 10);
        assert.equal(await page.locator(".court").count(), 10);
        assert.equal(await page.locator(".resting").count(), 10);
        assert.equal(await page.locator("#scheduleOutput b").count(), 0);
        assert.ok(await page.locator(".player").getByText("<b>Игрок & А</b> (ур. 5)", { exact: true }).count());
        const pairs = await page.locator(".team").evaluateAll(teams =>
            teams.map(team => [...team.children].map(node => node.textContent).sort().join("|")));
        assert.equal(pairs.length, 20);
        assert.equal(new Set(pairs).size, 20);
        assert.equal(await page.locator("#stats").textContent(), "Уникальных пар: 20. Повторов: 0.");
        assert.doesNotMatch(await page.locator("body").innerText(), /\p{Extended_Pictographic}/u);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

        await page.getByRole("button", { name: "Скопировать всё" }).click();
        await page.getByRole("status").getByText("Расписание скопировано.").waitFor();
        const copied = await page.evaluate(() => navigator.clipboard.readText());
        assert.equal((copied.match(/^Раунд /gm) ?? []).length, 10);
        assert.doesNotMatch(copied, /\p{Extended_Pictographic}/u);
        assert.match(copied, /<b>Игрок & А<\/b>/u);
        assert.doesNotMatch(copied, /\(ур\./u);
        assert.equal((copied.match(/^Корт 1: /gm) ?? []).length, 10);
        assert.equal((copied.match(/^На отдыхе: /gm) ?? []).length, 10);
        assert.equal(copied, copied.trimEnd());
        await page.getByRole("button", { name: "Начать заново" }).click();
        await page.locator("#playerCount").fill("4");
        await page.locator("#step1").getByRole("button", { name: "Далее" }).click();
        assert.equal(await firstPlayer.inputValue(), "<b>Игрок & А</b>");
        await page.locator("#step2").getByRole("button", { name: "Далее" }).click();
        assert.equal(await page.locator("#gameCount").inputValue(), "3");
        await generate.click();
        assert.equal(await page.locator(".team").count(), 6);
        await page.setViewportSize({ width: 320, height: 720 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.emulateMedia({ colorScheme: "dark" });
        await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), "rgb(14, 25, 38)");
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.reload();
        await page.locator('#stage.ready #pause.stopped').waitFor();
        const other = await context.newPage();
        other.on('pageerror', e => errors.push(e.message));
        await other.addInitScript(() => {
            const get = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type,...args) {
                if(type === 'webgl2') return null;
                return get.call(this,type,...args);
            };
        });
        await other.goto(page.url());
        await other.locator('#stage.fallback').waitFor({timeout:4500});
        assert.ok(!await other.locator('#detail').isVisible());
        for(const width of [320,390,730,768,1366]){
            await other.setViewportSize({width,height:820});
            await other.evaluate(async () => {
                const url = getComputedStyle(document.querySelector('#stage'), '::before').backgroundImage;
                const image = new Image();
                image.src = url.slice(5, -2);
                await image.decode();
                if (image.naturalWidth < 320) throw Error('Нет изображения корта');
            });
            assert.ok(await other.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
        }
        await other.locator('#step1 .primary').click();
        assert.ok(await other.locator('#step2').isVisible());
        console.log('Static fallback, 320–1366px passed');
        assert.deepEqual(errors, []);
        console.log("Chrome E2E passed: input validation, 10 rounds without repeats, clipboard, mobile layout, restart.");
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
