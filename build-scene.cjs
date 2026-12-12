const {buildSync} = require("esbuild");
const {readFileSync, writeFileSync} = require("node:fs");
const result = buildSync({
    entryPoints: ["scene/rally.js"],
    bundle: true,
    minify: true,
    target: "es2020",
    write: false
});
const bundle = Buffer.from(result.outputFiles[0].contents);
if (process.argv.includes("--check")) {
    if (!bundle.equals(readFileSync("scene.js"))) {
        throw Error("Сцена устарела. Выполните npm run build.");
    }
} else {
    writeFileSync("scene.js", bundle);
}
