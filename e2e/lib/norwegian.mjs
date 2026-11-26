// Issue #434: every text a player sees on a toolbox block has a Norwegian version, so the nb (and nn) editor shows no
// English block. Run by the editor suite; also on its own after `npm run build` in target/: node e2e/lib/norwegian.mjs
// It reads what the editor is built from, not the screen:
//   1. the core library's blocks (target/built/target.json, made by `npm run build`): the block text and the text
//      defaults (for example "Hi!") need a line in target/locales/nb/halisoncode/core-strings.json;
//   2. pxt's own blocks (math, logic, loops, lists, text, variables, functions) and the toolbox's default texts, which
//      pxt-core defines in code: they need a line in target/locales/nb/strings.json.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const target = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "target");

// Item names are a dropdown of about 1400 entries, not a block's text (left out by issue #434 on purpose).
const NOT_BLOCK_TEXT = /^Item\./;
// Text defaults that stay as they are, because the player guides use the same names: a robot called Miner, signals.
const KEPT_DEFAULTS = new Set(["robots.get|param|name|defl", "signals.send|param|name|defl", "signals.onReceived|param|name|defl"]);
// pxt texts that are the same in Norwegian: math function names and the letters in the toolbox's list example.
const SAME_IN_NORWEGIAN = new Set(["{id:op}sin", "{id:op}cos", "{id:op}tan", "{id:op}asin", "{id:op}acos", "{id:op}atan2", "a", "b", "c"]);

/** Whether a text has a word to translate once its parameters (%name, $name) and pxt's {id:...} prefix are gone. */
const hasWords = text => /\p{L}/u.test(text.replace(/^\{id:[^}]*\}/, "").replace(/[%$][\w.=]+/g, ""));

const json = file => JSON.parse(readFileSync(file, "utf8"));

/** The core library's block texts and text defaults that have no line in nb/halisoncode/core-strings.json. */
export function missingBlockTexts(dir = target) {
    const nb = json(join(dir, "locales", "nb", "halisoncode", "core-strings.json"));
    const apis = json(join(dir, "built", "target.json")).apiInfo["libs/core"].apis.byQName;
    const missing = [];
    for (const [qName, api] of Object.entries(apis)) {
        const a = api.attributes ?? {};
        if (!a.block || a.blockHidden || a.deprecated || NOT_BLOCK_TEXT.test(qName)) continue;
        if (hasWords(a.block) && !(`${qName}|block` in nb)) missing.push(`${qName}|block (${a.block})`);
        // pxt translates a default only when it is text (pxt.blocks.parameterDefaultToLocalizationString). It never
        // does for a method's own value ("this" in the text blocks): pxt gives it the type String, not string.
        for (const [param, value] of Object.entries(a.paramDefl ?? {})) {
            const type = api.parameters?.find(p => p.name === param)?.type;
            const key = `${qName}|param|${param}|defl`;
            if (type === "string" && hasWords(value) && !KEPT_DEFAULTS.has(key) && !(key in nb)) missing.push(`${key} (${value})`);
        }
    }
    return missing.sort();
}

/**
 * pxt's own block texts (pxt.Util.blf in the block definitions of pxtlib.js, and the {id:...} names among them) and
 * the default texts of the toolbox blocks (main.js), as the English strings nb/strings.json is keyed by.
 */
export function pxtBlockTexts(dir = target) {
    const pxtlib = readFileSync(join(dir, "node_modules", "pxt-core", "built", "pxtlib.js"), "utf8");
    const start = pxtlib.indexOf("_blockDefinitions = {");
    const end = pxtlib.indexOf("_blockDefinitions[pxtc.PAUSE_UNTIL_TYPE]", start);
    if (start < 0 || end < 0) throw new Error("pxtlib.js: the block definitions were not found; check this script after a pxt-core update");
    const definitions = pxtlib.slice(start, pxtlib.indexOf("};", end));
    const texts = new Set();
    for (const [, kind, text] of definitions.matchAll(/\b(blf|lf)\("((?:[^"\\]|\\.)*)"\)/g)) {
        if (kind === "blf" || text.startsWith("{id:")) texts.add(literalText(text));
    }
    const main = readFileSync(join(dir, "node_modules", "pxt-core", "built", "web", "main.js"), "utf8");
    for (const [, text] of main.matchAll(/<field name="TEXT">\$\{(?:\w+\.)*lf\("((?:[^"\\]|\\.)*)"\)\}/g)) texts.add(literalText(text));
    // A pattern that stops matching after a pxt-core update must not pass as "nothing missing".
    if (texts.size < 50 || !texts.has("remainder of %1 / %2") || !texts.has("Hello")) {
        throw new Error(`pxt-core: only ${texts.size} block texts found; check this script after a pxt-core update`);
    }
    return [...texts];
}

/** A JavaScript string literal's text. JSON reads every escape in pxt's compiled code except an escaped single quote. */
function literalText(text) {
    try {
        return JSON.parse(`"${text.replace(/\\'/g, "'")}"`);
    } catch {
        throw new Error(`pxt-core: cannot read the text ${text}; check this script after a pxt-core update`);
    }
}

/** pxt's own block texts that have no line in nb/strings.json. */
export function missingPxtTexts(dir = target) {
    const nb = json(join(dir, "locales", "nb", "strings.json"));
    return pxtBlockTexts(dir).filter(text => !(text in nb) && hasWords(text) && !SAME_IN_NORWEGIAN.has(text)).sort();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    const missing = [...missingBlockTexts().map(m => `locales/nb/halisoncode/core-strings.json: ${m}`),
        ...missingPxtTexts().map(m => `locales/nb/strings.json: ${JSON.stringify(m)}`)];
    for (const line of missing) console.log(`missing ${line}`);
    console.log(missing.length === 0 ? "norwegian: ok" : `norwegian: ${missing.length} block texts have no Norwegian`);
    process.exit(missing.length === 0 ? 0 : 1);
}
