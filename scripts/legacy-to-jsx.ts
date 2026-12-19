/**
 * One-off converter: legacy/*.html -> TSX components (Sprint 2).
 *
 *   npx tsx scripts/legacy-to-jsx.ts
 *
 * Writes:
 *   src/components/site/chrome.tsx   shared skip link, overlays, header, menu, footer, modal
 *   src/views/<page>.tsx             everything between the menu and the footer
 *
 * The output is committed and then maintained by hand: since Sprint 3 the views
 * render database content. Re-running would overwrite that work, so the script
 * refuses unless given --force (e.g. to diff a fresh conversion in a scratch
 * branch).
 *
 * Rules that keep the rendered page identical:
 * - Attribute names are mapped to React's (class -> className, srcset -> srcSet,
 *   SVG stroke-width -> strokeWidth, ...); inline styles become objects.
 * - Whitespace is collapsed as the browser would. A whitespace-only node is kept
 *   only between two inline siblings (where it renders as a gap).
 * - Anything unexpected (event-handler attributes, unknown tags) throws.
 */
import * as cheerio from "cheerio";
import type { AnyNode, Element, Text } from "domhandler";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

if (!process.argv.includes("--force")) {
  console.error("legacy-to-jsx: the views are maintained by hand since Sprint 3; re-running would overwrite them. Pass --force to do it anyway.");
  process.exit(1);
}

const ROOT = process.cwd();
const LEGACY = path.join(ROOT, "legacy");

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const INLINE = new Set([
  "a", "abbr", "b", "bdi", "bdo", "br", "button", "cite", "code", "data", "dfn", "em", "i", "img", "input", "kbd",
  "label", "mark", "q", "s", "samp", "select", "small", "span", "strong", "sub", "sup", "svg", "textarea", "time",
  "u", "var", "wbr", "picture", "video", "audio", "iframe",
]);
const BOOLEAN = new Set([
  "hidden", "required", "disabled", "selected", "checked", "autoplay", "muted", "loop", "playsinline", "novalidate",
  "allowfullscreen", "readonly", "multiple", "open", "defer", "async", "reversed", "autofocus", "controls", "inert",
]);
/** Attributes React types as numbers. */
const NUMERIC = new Set(["tabindex", "rows", "cols", "size", "span", "start", "maxlength", "minlength", "colspan", "rowspan"]);
const RENAME: Record<string, string> = {
  class: "className", for: "htmlFor", tabindex: "tabIndex", srcset: "srcSet", crossorigin: "crossOrigin",
  autocomplete: "autoComplete", inputmode: "inputMode", novalidate: "noValidate", fetchpriority: "fetchPriority",
  allowfullscreen: "allowFullScreen", maxlength: "maxLength", minlength: "minLength", readonly: "readOnly",
  playsinline: "playsInline", autofocus: "autoFocus", spellcheck: "spellCheck", enterkeyhint: "enterKeyHint",
  datetime: "dateTime", frameborder: "frameBorder", referrerpolicy: "referrerPolicy", colspan: "colSpan",
  rowspan: "rowSpan", enctype: "encType", "accept-charset": "acceptCharset", "http-equiv": "httpEquiv",
  charset: "charSet", "xlink:href": "xlinkHref", "xmlns:xlink": "xmlnsXlink", "xml:space": "xmlSpace",
};

const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function styleObject(css: string): string {
  const parts = css.split(";").map((d) => d.trim()).filter(Boolean).map((d) => {
    const i = d.indexOf(":");
    if (i < 0) throw new Error(`bad style declaration: ${d}`);
    const prop = d.slice(0, i).trim();
    const value = d.slice(i + 1).trim();
    const key = prop.startsWith("--") ? prop : prop.startsWith("-") ? camel(prop[1].toUpperCase() + prop.slice(2)) : camel(prop);
    return `${JSON.stringify(key)}: ${JSON.stringify(value)}`;
  });
  return `{{ ${parts.join(", ")} }}`;
}

/** A JSX attribute string literal decodes HTML entities, so use a JS string when needed. */
const attrValue = (v: string) => (/[&"\\\n{}<>]/.test(v) ? `{${JSON.stringify(v)}}` : `"${v}"`);

export type Hooks = {
  /** Return replacement attributes source for an element, or undefined to use the default. */
  attrs?: (el: Element, $: cheerio.CheerioAPI) => string[] | undefined;
};

function attributes(el: Element, $: cheerio.CheerioAPI, hooks: Hooks): string[] {
  const custom = hooks.attrs?.(el, $);
  if (custom) return custom;
  const out: string[] = [];
  for (const [name, value] of Object.entries(el.attribs)) {
    if (/^on/i.test(name)) throw new Error(`event handler attribute ${name} on <${el.name}>`);
    if (el.name === "option" && name === "selected") continue; // handled by <select defaultValue>
    if (name === "style") { out.push(`style=${styleObject(value)}`); continue; }
    if (name.startsWith("data-") || name.startsWith("aria-")) { out.push(`${name}=${attrValue(value)}`); continue; }
    const key = RENAME[name] ?? (name.includes("-") ? camel(name) : name);
    if (BOOLEAN.has(name) && (value === "" || value === name)) { out.push(key); continue; }
    if (NUMERIC.has(name) && /^-?\d+$/.test(value)) { out.push(`${key}={${value}}`); continue; }
    out.push(`${key}=${attrValue(value)}`);
  }
  if (el.name === "select") {
    const sel = $(el).find("option[selected]").first();
    if (sel.length) out.push(`defaultValue=${attrValue(sel.attr("value") ?? sel.text())}`);
  }
  return out;
}

const isWs = (n: AnyNode) => n.type === "text" && /^\s*$/.test((n as Text).data);
const isInlineNode = (n: AnyNode | null | undefined) =>
  !!n && ((n.type === "text" && !isWs(n)) || (n.type === "tag" && INLINE.has((n as Element).name)));

function siblings(n: AnyNode) {
  const parent = n.parent as Element | null;
  const list: AnyNode[] = (parent?.children ?? []).filter((c) => c.type !== "comment");
  const i = list.indexOf(n);
  return { prev: list[i - 1], next: list[i + 1] };
}

export function toJsx(node: AnyNode, $: cheerio.CheerioAPI, indent = 0, hooks: Hooks = {}): string {
  const pad = "  ".repeat(indent);
  if (node.type === "comment") {
    const t = (node as unknown as { data: string }).data.trim().replace(/\*\//g, "* /");
    return t ? `${pad}{/* ${t} */}` : "";
  }
  if (node.type === "text") {
    const raw = (node as Text).data;
    const { prev, next } = siblings(node);
    if (isWs(node)) return isInlineNode(prev) && isInlineNode(next) ? `${pad}{" "}` : "";
    let t = raw.replace(/\s+/g, " ");
    if (!isInlineNode(prev)) t = t.replace(/^ /, "");
    if (!isInlineNode(next)) t = t.replace(/ $/, "");
    return /^[^&{}<>"'`\\]+$/.test(t) && t === t.trim() ? `${pad}${t}` : `${pad}{${JSON.stringify(t)}}`;
  }
  if (node.type === "script" || node.type === "style" || node.type === "tag") {
    const el = node as Element;
    const attrs = attributes(el, $, hooks);
    const open = `${pad}<${el.name}${attrs.length ? " " + attrs.join(" ") : ""}`;
    if (node.type === "script" || node.type === "style") {
      const body = $(el).text();
      return body ? `${open} dangerouslySetInnerHTML={{ __html: ${JSON.stringify(body)} }} />` : `${open} />`;
    }
    if (el.name === "textarea") {
      const v = $(el).text();
      return v ? `${open} defaultValue=${attrValue(v)} />` : `${open} />`;
    }
    if (VOID.has(el.name)) return `${open} />`;
    const kids = el.children.map((c) => toJsx(c, $, indent + 1, hooks)).filter(Boolean);
    if (!kids.length) return `${open} />`;
    const oneLine = `${open}>${kids.map((k) => k.trim()).join("")}</${el.name}>`;
    if (oneLine.length <= 140 && !kids.some((k) => k.includes("\n"))) return oneLine;
    return `${open}>\n${kids.join("\n")}\n${pad}</${el.name}>`;
  }
  if (node.type === "cdata" || node.type === "directive") return "";
  throw new Error(`unexpected node type ${node.type}`);
}

/* --------------------------------------------------------------- driver */

const PAGES = { index: "home", events: "events", services: "services", gallery: "gallery", journey: "journey", about: "about", contact: "contact", "404": "not-found" } as const;

const header = (title: string, src: string) =>
  `/**\n * ${title}\n * Ported from ${src} by scripts/legacy-to-jsx.ts (Sprint 2). Markup must stay identical\n * to the legacy site; the parity tests in tests/e2e compare them.\n */\n`;

function main() {
  const load = (f: string) => cheerio.load(readFileSync(path.join(LEGACY, f), "utf8"));
  mkdirSync(path.join(ROOT, "src/views"), { recursive: true });
  mkdirSync(path.join(ROOT, "src/components/site"), { recursive: true });

  // views: body children between the mobile menu and the footer
  for (const [file, name] of Object.entries(PAGES)) {
    const $ = load(`${file}.html`);
    const nodes = $("body").contents().toArray();
    const start = nodes.findIndex((n) => n.type === "tag" && $(n).is("div.menu")) + 1;
    const end = nodes.findIndex((n) => n.type === "tag" && $(n).is("footer.site-footer"));
    if (start <= 0 || end < start) throw new Error(`${file}: menu/footer not found`);
    const body = nodes.slice(start, end).map((n) => toJsx(n, $, 2)).filter(Boolean).join("\n");
    const component = name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("") + "View";
    writeFileSync(
      path.join(ROOT, `src/views/${name}.tsx`),
      `${header(`Page content: ${file}.html`, `legacy/${file}.html`)}export default function ${component}() {\n  return (\n    <>\n${body}\n    </>\n  );\n}\n`,
    );
    console.log(`src/views/${name}.tsx`);
  }

  // shared chrome, from the home page; header nav links get aria-current from `active`
  const $ = load("index.html");
  const navHook: Hooks = {
    attrs: (el, $$) => {
      if (el.name !== "a" || !("data-nav" in el.attribs)) return undefined;
      const rest = attributes({ ...el, attribs: Object.fromEntries(Object.entries(el.attribs).filter(([k]) => k !== "aria-current")) } as Element, $$, {});
      return [...rest, `aria-current={active === ${JSON.stringify(el.attribs["data-nav"])} ? "page" : undefined}`];
    },
  };
  const before = $("body").contents().toArray().filter((n) => n.type === "tag" && $(n).is(".skip-link, .preloader, .page-curtain, .grain, .cursor"));
  const part = (sel: string, hooks: Hooks = {}) => toJsx($(sel)[0], $, 2, hooks);
  writeFileSync(path.join(ROOT, "src/components/site/chrome.tsx"), `${header("Shared page chrome (identical on every legacy page)", "legacy/index.html")}
export type NavKey = "index" | "events" | "services" | "gallery" | "journey" | "about" | "contact";

/** Skip link, preloader, page curtain, grain and custom cursor. */
export function Overlays() {
  return (
    <>
${before.map((n) => toJsx(n, $, 3)).join("\n")}
    </>
  );
}

export function Header({ active }: { active?: NavKey }) {
  return (
${part("header.site-header", navHook)}
  );
}

export function Menu() {
  return (
${part("div.menu")}
  );
}

export function Footer() {
  return (
${part("footer.site-footer")}
  );
}

export function Modal() {
  return (
${part("div.modal")}
  );
}
`);
  console.log("src/components/site/chrome.tsx");
}

main();
