"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const context = vm.createContext({});
const { buildSchedule, maximumRounds } = vm.runInContext(
    fs.readFileSync(path.join(__dirname, "../scheduler.js"), "utf8")
        + "\n({ buildSchedule, maximumRounds });",
    context
);

function randomGenerator(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
    };
}

function checkSchedule(players, count, mode, seed) {
    const schedule = buildSchedule(players, count, mode, randomGenerator(seed));
    const courtCount = Math.floor(players.length / 4);
    const used = new Set();
    assert.equal(schedule.length, count);

    for (const { courts, resting } of schedule) {
        assert.equal(courts.length, courtCount);
        const assigned = new Set();
        for (const [first, second] of courts) {
            for (const team of [first, second]) {
                assert.equal(team.length, 2);
                const key = team.map(player => player.id).sort((a, b) => a - b).join(",");
                assert.ok(!used.has(key), `Повтор пары ${key}`);
                used.add(key);
                for (const player of team) {
                    assert.ok(!assigned.has(player), "Игрок уже назначен на корт");
                    assigned.add(player);
                }
            }
        }
        assert.equal(resting.length, players.length - courtCount * 4);
        for (const player of resting) {
            assert.ok(!assigned.has(player), "Игрок одновременно играет и отдыхает");
            assigned.add(player);
        }
        assert.deepEqual(assigned, new Set(players));
    }
    assert.equal(used.size, count * courtCount * 2);
}

for (const [index, limit] of [3, 5, 7, 10, 7, 9, 11, 13, 11, 13, 15].entries()) {
    const size = index + 4;
    test(`Уникальные пары и занятость кортов: ${size} игроков, до ${limit} раундов`, () => {
        const players = Array.from({ length: size }, (_, id) => ({
            id,
            name: ["А-Б", "В", "А", "Б-В"][id] ?? `Игрок ${id + 1}`,
            level: id % 5 + 1
        }));
        assert.equal(maximumRounds(size), limit);
        for (const [mode, seed] of [["mixed", 1], ["balanced", 2], ["competitive", 3]]) {
            for (const count of [1, Math.ceil(limit / 2), limit]) {
                checkSchedule(players, count, mode, seed);
            }
        }
        for (const count of [0, NaN, 1.5, limit + 1]) {
            assert.throws(() => buildSchedule(players, count, "mixed"), { name: "RangeError" });
        }
    });
}

test("Режимы по-разному подбирают напарников и соперников", () => {
    const players = [1, 2, 4, 5].map(level => ({ name: `Игрок ${level}`, level }));
    const pairs = mode => Array.from(
        buildSchedule(players, 1, mode, randomGenerator(1))[0].courts[0],
        team => Array.from(team, player => player.level).sort()
    ).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(pairs("mixed"), [[1, 5], [2, 4]]);
    assert.deepEqual(pairs("balanced"), [[1, 2], [4, 5]]);

    const groups = Array.from({ length: 8 }, (_, id) => ({
        name: `Игрок ${id + 1}`,
        level: id < 4 ? 1 : 5
    }));
    const { courts } = buildSchedule(groups, 1, "competitive", randomGenerator(1))[0];
    assert.deepEqual(
        Array.from(courts, court => [...new Set(court.flat().map(player => player.level))]),
        [[1], [5]]
    );
});
