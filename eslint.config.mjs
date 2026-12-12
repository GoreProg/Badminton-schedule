export default [
    {
        files: ["app.js", "scheduler.js", "tests/**/*.cjs", "scene/*.js", "build-scene.cjs", "e2e/*.cjs"],
        rules: {
            "no-constant-binary-expression": "error",
            "no-dupe-args": "error",
            "no-dupe-keys": "error",
            "no-unreachable": "error",
            "no-unused-expressions": "error",
            "prefer-const": "error"
        }
    }
];
