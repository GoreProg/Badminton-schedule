"use strict";

/** @param {string} id */
function element(id) {
    const node = document.getElementById(id);
    if (!node) throw new Error(`Отсутствует элемент ${id}.`);
    return node;
}

/** @param {string} id */
function numberInput(id) {
    return /** @type {HTMLInputElement} */ (element(id));
}
const defaultNames = [
    "Степа", "Аня В", "Саша", "Гриша Н", "Света", "Лера",
    "Вера", "Андрей", "Аня Н", "Егор", "Миша", "Гриша П"
];
const emoji = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u20e3]/u;
/** @type {Player[]} */
let players = [];
let scheduleText = "";
/** @type {number | undefined} */
let messageTimer;

/**
 * @template {keyof HTMLElementTagNameMap} Tag
 * @param {Tag} tag
 * @param {string} className
 * @param {string} content
 */
function createElement(tag, className, content = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = content;
    return node;
}

function readPlayers() {
    return [...element("playersContainer").children].map(row => {
        const input = row.querySelector("input");
        const select = row.querySelector("select");
        if (!input || !select) throw new Error("Строка игрока заполнена не полностью.");
        return { name: input.value.trim() || input.placeholder, level: Number(select.value) };
    });
}

/** @param {string} id */
function showStep(id) {
    for (const step of ["step1", "step2", "step3", "results"]) {
        element(step).classList.toggle("hidden", step !== id);
    }
    for (const step of document.querySelectorAll(".steps li")) {
        if (step.getAttribute("data-step") === id) {
            step.setAttribute("aria-current", "step");
        } else {
            step.removeAttribute("aria-current");
        }
    }
    element("message").classList.add("hidden");
    document.body.classList.toggle("editing",id !== "step1");
    element("generator").classList.toggle("show-results", id === "results");
    element(id).querySelector("h2")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
}

function goToStep2() {
    const count = numberInput("playerCount").valueAsNumber;
    if (!Number.isInteger(count) || count < 4 || count > 14) {
        showMessage("Введите целое число от 4 до 14.", "error");
        return;
    }

    const container = element("playersContainer");
    const previousRows = [...container.children];
    const rows = [];
    for (let i = 0; i < count; i++) {
        const row = createElement("div", "player-row");
        const input = createElement("input", "player-name");
        const placeholder = `Игрок ${i + 1}`;
        input.placeholder = placeholder;
        input.enterKeyHint = i + 1 === count ? "done" : "next";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.onkeydown = event => {
            if (event.key !== "Enter" || event.isComposing) return;
            const next = row.nextElementSibling?.querySelector("input");
            if (!next) return;
            event.preventDefault();
            next.focus();
            next.select();
            next.scrollIntoView({ block: "center" });
        };
        input.oninput = () => input.removeAttribute("aria-invalid");
        input.value = previousRows[i]?.querySelector("input")?.value ?? defaultNames[i] ?? "";
        input.setAttribute("aria-label", `Имя игрока ${i + 1}`);

        const select = createElement("select", "");
        select.setAttribute("aria-label", `Уровень игрока ${i + 1}`);
        for (let level = 1; level <= 5; level++) {
            select.add(new Option(`Уровень ${level}`, String(level)));
        }
        select.value = previousRows[i]?.querySelector("select")?.value ?? "3";
        row.append(input, select);
        rows.push(row);
    }
    container.replaceChildren(...rows);
    showStep("step2");
}

/** @param {HTMLInputElement} input */
function revealNameError(input) {
    input.setAttribute("aria-invalid", "true");
    input.focus({ preventScroll: true });
    input.select();
    input.scrollIntoView({ block: "center" });
}

function goToStep3() {
    const roster = readPlayers();
    const inputs = element("playersContainer").querySelectorAll("input");
    for (const input of inputs) input.removeAttribute("aria-invalid");
    const invalid = roster.findIndex(player => emoji.test(player.name));
    if (invalid !== -1) {
        revealNameError(inputs[invalid]);
        showMessage("Удалите смайлики из имён игроков.", "error");
        return;
    }
    const names = roster.map(({ name }) => name.normalize("NFC").replace(/\s+/g, " ").toLocaleLowerCase("ru"));
    const repeated = names.findIndex((name, i) => names.indexOf(name) !== i);
    if (repeated !== -1) {
        revealNameError(inputs[repeated]);
        showMessage("Укажите разные имена игроков, например с инициалами.", "error");
        return;
    }

    players = roster;
    const maximum = maximumRounds(players.length);
    const input = numberInput("gameCount");
    input.max = String(maximum);
    if (!Number.isInteger(input.valueAsNumber) || input.valueAsNumber < 1) {
        input.value = String(Math.min(9, maximum));
    } else if (input.valueAsNumber > maximum) {
        input.value = String(maximum);
    }
    element("roundLimit").textContent = `Доступно раундов без повторов: до ${maximum}. Кортов в раунде: ${courtsFor(players.length)}.`;
    showStep("step3");
}

/** @param {Player} player */
function playerText(player) {
    return `${player.name} (ур. ${player.level})`;
}

function generateSchedule() {
    const roundCount = numberInput("gameCount").valueAsNumber;
    const maximum = maximumRounds(players.length);
    if (!Number.isInteger(roundCount) || roundCount < 1 || roundCount > maximum) {
        showMessage(`Введите целое число раундов от 1 до ${maximum}.`, "error");
        return;
    }

    const schedule = buildSchedule(players, roundCount, (/** @type {HTMLSelectElement} */ (element("balanceType"))).value);
    /** @type {HTMLElement[]} */
    const cards = [];
    /** @type {string[]} */
    const text = [];
    schedule.forEach(({ courts, resting }, index) => {
        const title = `Раунд ${index + 1}`;
        const card = createElement("section", "game-card");
        card.append(createElement("h3", "game-title", title));
        text.push(title);

        courts.forEach(([teamA, teamB], courtIndex) => {
            const heading = `Корт ${courtIndex + 1}`;
            const court = createElement("div", "court");
            const teams = createElement("div", "teams");
            for (const team of [teamA, teamB]) {
                if (team === teamB) teams.append(createElement("div", "vs", "против"));
                const teamNode = createElement("div", "team");
                teamNode.append(...team.map(player => createElement("div", "player", playerText(player))));
                teams.append(teamNode);
            }
            court.append(createElement("h4", "court-header", heading), teams);
            card.append(court);
            text.push(`${heading}: ${teamA.map(player => player.name).join(" + ")} против ${teamB.map(player => player.name).join(" + ")}`);
        });

        if (resting.length) {
            const restText = `На отдыхе: ${resting.map(playerText).join(", ")}`;
            card.append(createElement("div", "resting", restText));
            text.push(`На отдыхе: ${resting.map(player => player.name).join(", ")}`);
        }
        text.push("");
        cards.push(card);
    });
    element("scheduleOutput").replaceChildren(...cards);
    const total = schedule.reduce((sum, round) => sum + round.courts.length * 2, 0);
    element("stats").textContent = `Уникальных пар: ${total}. Повторов: 0.`;
    scheduleText = text.join("\n").trimEnd();
    showStep("results");
}

async function copyAll() {
    if (!scheduleText) return;
    let copied = false;
    try {
        await navigator.clipboard.writeText(scheduleText);
        copied = true;
    } catch {
        const textarea = createElement("textarea", "");
        textarea.value = scheduleText;
        const previousFocus = document.activeElement;
        document.body.append(textarea);
        try {
            textarea.select();
            copied = document.execCommand("copy");
        } catch {
            copied = false;
        } finally {
            textarea.remove();
            if (previousFocus instanceof HTMLElement) previousFocus.focus();
        }
    }
    showMessage(copied ? "Расписание скопировано." : "Не удалось скопировать расписание.", copied ? "" : "error");
}

function restart() {
    scheduleText = "";
    element("scheduleOutput").replaceChildren();
    showStep("step1");
}

/**
 * @param {string} text
 * @param {string} type
 */
function showMessage(text, type) {
    const message = element("message");
    clearTimeout(messageTimer);
    message.textContent = text;
    message.classList.toggle("error", type === "error");
    message.classList.remove("hidden");
    messageTimer = setTimeout(() => message.classList.add("hidden"), 3000);
}

function updateCourtSummary() {
    const count = numberInput("playerCount").valueAsNumber;
    const valid = Number.isInteger(count) && count >= 4 && count <= 14;
    const courts = valid ? courtsFor(count) : 0;
    element("courtWord").textContent = courts === 1 ? "корт" : "корта";
    setDisabled("less", valid && count === 4);
    setDisabled("more", valid && count === 14);
    element("courtCount").textContent = valid ? String(courts) : "—";
    element("activeCount").textContent = valid ? String(courts * 4) : "—";
    element("restCount").textContent = valid ? String(count - courts * 4) : "—";
}

numberInput("playerCount").addEventListener("input", updateCourtSummary);
updateCourtSummary();

/** @param {string} id @param {boolean} disabled */
function setDisabled(id, disabled) {
    element(id).toggleAttribute("disabled", disabled);
}

/** @param {number} delta */
function changeCount(delta) {
    const input = numberInput("playerCount");
    const count = Number.isInteger(input.valueAsNumber) ? input.valueAsNumber : 4;
    input.value = String(Math.min(14, Math.max(4, count + delta)));
    updateCourtSummary();
}

element("less").onclick = () => changeCount(-1);
element("more").onclick = () => changeCount(1);

element("step1").onsubmit = () => { goToStep2(); return false; };
element("step2").onsubmit = () => { goToStep3(); return false; };
element("step3").onsubmit = () => { generateSchedule(); return false; };

const guide = /** @type {HTMLDialogElement} */ (element("guide"));
element("help").onclick = () => guide.showModal();

const darkMode = window.matchMedia("(prefers-color-scheme: dark)");
const themeButton = element("theme");

/** @param {boolean} dark */
function applyTheme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    themeButton.setAttribute("aria-pressed", String(dark));
}

applyTheme(darkMode.matches);
darkMode.addEventListener("change", event => applyTheme(event.matches));
themeButton.onclick = () => applyTheme(document.documentElement.dataset.theme !== "dark");
