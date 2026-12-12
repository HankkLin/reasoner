import { activate, versions, base } from "./release.ts";

activate(base, process.argv[2]);
console.log("Default preview", versions(base));
