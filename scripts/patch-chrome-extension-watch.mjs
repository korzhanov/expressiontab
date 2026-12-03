#!/usr/bin/env bun
/**
 * Патч vite-plugin-chrome-extension@0.0.7 для Vite watch rebuild (#1).
 *
 * На 1-м options() плагин delete'ит input.manifest у объекта, который Vite
 * сохраняет в config. На rebuild приходит уже {} (getter больше не спасает),
 * а manifest в кэше → resolveInput пропускается →
 * "You must supply options.input to rollup".
 *
 * Идемпотентно: повторный запуск не дублирует патч.
 */
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

const root = join(import.meta.dir, "..");
const pkgDir = join(root, "node_modules/vite-plugin-chrome-extension");
const MARKER = "/* expressiontab-patch:#1-watch-input */";

const OLD_LF = `        async options(options) {
            // Do not reload manifest without changes
            if (!manifestProcessor.manifest) {
                manifestProcessor.load(options);
                options.input = manifestProcessor.resolveInput(options.input);
            }`;

const NEW_LF = `        async options(options) {
            ${MARKER}
            // #1: watch rebuild — input becomes {} after first delete of .manifest
            const inputObj =
                options.input &&
                typeof options.input === "object" &&
                !Array.isArray(options.input)
                    ? options.input
                    : null;
            const inputEmpty =
                !options.input ||
                (inputObj && Object.keys(inputObj).length === 0) ||
                (Array.isArray(options.input) && options.input.length === 0);
            const inputHasManifest = !!(inputObj && inputObj.manifest);
            if (!manifestProcessor.manifest) {
                manifestProcessor.load(options);
                options.input = manifestProcessor.resolveInput(options.input);
            } else if (inputHasManifest || inputEmpty) {
                options.input = manifestProcessor.resolveInput(options.input || {});
            }`;

/** @param {string} s */
function toCrlf(s) {
  return s.replace(/\n/g, "\r\n");
}

/** Strip previous patch so we can re-apply an updated body. */
/** @param {string} src */
function stripOldPatch(src) {
  if (!src.includes(MARKER)) return src;
  // Revert to stock options() head, then re-patch
  const stock = OLD_LF;
  const stockCrlf = toCrlf(OLD_LF);
  const reLf =
    /        async options\(options\) \{\n            \/\* expressiontab-patch:#1-watch-input \*\/[\s\S]*?            if \(!manifestProcessor\.manifest\) \{\n                manifestProcessor\.load\(options\);\n                options\.input = manifestProcessor\.resolveInput\(options\.input\);\n            \}(?: else if \([\s\S]*?\n            \})?/;
  const reCrlf =
    /        async options\(options\) \{\r\n            \/\* expressiontab-patch:#1-watch-input \*\/[\s\S]*?            if \(!manifestProcessor\.manifest\) \{\r\n                manifestProcessor\.load\(options\);\r\n                options\.input = manifestProcessor\.resolveInput\(options\.input\);\r\n            \}(?: else if \([\s\S]*?\r\n            \})?/;
  if (reCrlf.test(src)) return src.replace(reCrlf, stockCrlf);
  if (reLf.test(src)) return src.replace(reLf, stock);
  return src;
}

/** @param {string} filePath */
function patchFile(filePath) {
  if (!existsSync(filePath)) {
    console.warn(`[patch-chrome-ext] skip missing ${filePath}`);
    return false;
  }
  let src = stripOldPatch(readFileSync(filePath, "utf8"));
  // drop leftover dbg hooks from local experiments
  src = src.replace(
    /console\.error\('\[dbg-input\]'[\s\S]*?\);\s*/g,
    ""
  );
  if (src.includes(MARKER) && src.includes("inputEmpty")) {
    return true;
  }
  let next = null;
  if (src.includes(OLD_LF)) {
    next = src.replace(OLD_LF, NEW_LF);
  } else if (src.includes(toCrlf(OLD_LF))) {
    next = src.replace(toCrlf(OLD_LF), toCrlf(NEW_LF));
  } else {
    console.error(
      `[patch-chrome-ext] не найден целевой фрагмент options() в ${filePath}`
    );
    return false;
  }
  writeFileSync(filePath, next);
  console.warn(`[patch-chrome-ext] patched ${filePath}`);
  return true;
}

const okEsm = patchFile(join(pkgDir, "lib/index-esm.js"));
const okCjs = patchFile(join(pkgDir, "lib/index-cjs.js"));

if (!okEsm || !okCjs) {
  process.exit(1);
}
