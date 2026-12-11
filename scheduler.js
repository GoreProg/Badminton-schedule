"use strict";

/** @typedef {{name: string, level: number}} Player */
/** @typedef {[number, number]} Pair */
/** @typedef {{courts: [Player[], Player[]][], resting: Player[]}} Round */

/** @param {number} playerCount */
function courtsFor(playerCount) {
    return Math.floor(playerCount / 4);
}

/** @param {number} playerCount */
function maximumRounds(playerCount) {
    const possiblePairs = playerCount * (playerCount - 1) / 2;
    return Math.floor(possiblePairs / (2 * courtsFor(playerCount)));
}

/**
 * @template T
 * @param {T[]} items
 * @param {() => number} random
 */
function shuffle(items, random) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

/**
 * @param {Pair[]} larger
 * @param {Pair[]} smaller
 * @param {number} playerCount
 * @returns {[Pair[], Pair[]]}
 */
function rebalanceRounds(larger, smaller, playerCount) {
    const neighbors = [larger, smaller].map(round => {
        /** @type {(Pair | null)[]} */
        const byPlayer = Array(playerCount).fill(null);
        for (const pair of round) {
            for (const player of pair) byPlayer[player] = pair;
        }
        return byPlayer;
    });

    // A larger matching has an alternating path with one extra edge of its own.
    // Swapping the path keeps each round conflict-free and transfers one pair.
    for (let start = 0; start < playerCount; start++) {
        if (!neighbors[0][start] || neighbors[1][start]) continue;
        /** @type {Set<Pair>[]} */
        const path = [new Set(), new Set()];
        let player = start;
        let side = 0;
        for (let pair = neighbors[side][player]; pair; pair = neighbors[side][player]) {
            path[side].add(pair);
            player = pair[0] === player ? pair[1] : pair[0];
            side = 1 - side;
        }
        if (side === 1) {
            return [
                larger.filter(pair => !path[0].has(pair)).concat([...path[1]]),
                smaller.filter(pair => !path[1].has(pair)).concat([...path[0]])
            ];
        }
    }
    throw new Error("Не удалось распределить пары по раундам.");
}

/** @param {number} playerCount */
function uniquePairRounds(playerCount) {
    const ringSize = playerCount + playerCount % 2;
    const ring = Array.from({ length: ringSize }, (_, index) => index);
    /** @type {Pair[][]} */
    const rounds = Array.from({ length: maximumRounds(playerCount) }, () => []);

    // The circle method assigns each unordered pair of players to exactly one round.
    for (let round = 0; round < ringSize - 1; round++) {
        for (let i = 0; i < ringSize / 2; i++) {
            const first = ring[i];
            const second = ring[ringSize - 1 - i];
            if (first < playerCount && second < playerCount) {
                rounds[round].push([first, second]);
            }
        }
        ring.splice(1, 0, ring[ring.length - 1]);
        ring.pop();
    }

    // Redistribute pairs into any additional rounds made possible by spare players.
    while (true) {
        let smallest = 0;
        let largest = 0;
        for (let i = 1; i < rounds.length; i++) {
            if (rounds[i].length < rounds[smallest].length) smallest = i;
            if (rounds[i].length > rounds[largest].length) largest = i;
        }
        if (rounds[largest].length - rounds[smallest].length <= 1) return rounds;
        [rounds[largest], rounds[smallest]] = rebalanceRounds(
            rounds[largest], rounds[smallest], playerCount
        );
    }
}

/**
 * @param {Player[]} players
 * @param {number} roundCount
 * @param {string} mode
 * @param {() => number} random
 * @returns {Round[]}
 */
function buildSchedule(players, roundCount, mode, random = Math.random) {
    const playerCount = players.length;
    if (playerCount < 4 || playerCount > 14 || !Number.isInteger(roundCount)
        || roundCount < 1 || roundCount > maximumRounds(playerCount)) {
        throw new RangeError("Недопустимое количество игроков или раундов.");
    }

    const pairsPerRound = courtsFor(playerCount) * 2;
    const pairRounds = uniquePairRounds(playerCount);
    const indices = players.map((_, index) => index);
    /** @param {Pair} pair */
    const strength = ([first, second]) => players[first].level + players[second].level;
    /** @param {Pair} pair */
    const competitiveStrength = ([first, second]) => players[first].level ** 2 + players[second].level ** 2;
    /** @type {Round[]} */
    let bestSchedule = [];
    let bestScore = Infinity;

    // Sample complete schedules to improve rest and level balance without reusing pairs.
    for (let attempt = 0; attempt < 256; attempt++) {
        const lineup = shuffle([...indices], random);
        const appearances = indices.map(() => 0);
        let levelPenalty = 0;
        const schedule = shuffle([...pairRounds], random).slice(0, roundCount).map(round => {
            /** @type {Pair[]} */
            const assignedPairs = round.map(([a, b]) => [lineup[a], lineup[b]]);
            const pairs = shuffle(assignedPairs, random);
            pairs.sort(([a, b], [c, d]) => appearances[a] + appearances[b] - appearances[c] - appearances[d]);
            pairs.length = pairsPerRound;
            const onCourt = new Set(pairs.flat());
            for (const index of onCourt) appearances[index]++;

            if (mode === "competitive") {
                pairs.sort((a, b) => competitiveStrength(a) - competitiveStrength(b));
            } else {
                pairs.sort((a, b) => strength(a) - strength(b));
                for (const [a, b] of pairs) {
                    const gap = Math.abs(players[a].level - players[b].level);
                    levelPenalty += mode === "mixed" ? -3 * gap : 3 * gap;
                }
            }

            /** @type {Round["courts"]} */
            const courts = [];
            for (let i = 0; i < pairs.length; i += 2) {
                const teamA = pairs[i];
                const teamB = pairs[i + 1];
                levelPenalty += Math.abs(strength(teamA) - strength(teamB));
                if (mode === "competitive") {
                    const levels = [...teamA, ...teamB].map(index => players[index].level);
                    levelPenalty += 3 * (Math.max(...levels) - Math.min(...levels));
                }
                courts.push([teamA.map(index => players[index]), teamB.map(index => players[index])]);
            }
            return { courts, resting: indices.filter(index => !onCourt.has(index)).map(index => players[index]) };
        });

        const restPenalty = appearances.reduce((total, count) => total + count ** 2, 0);
        const score = 20 * restPenalty + levelPenalty;
        if (score < bestScore) {
            bestScore = score;
            bestSchedule = schedule;
        }
    }
    return bestSchedule;
}
