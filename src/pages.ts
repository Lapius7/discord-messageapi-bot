import terms from "../docs/TERMS.md";
import privacy from "../docs/PRIVACY.md";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(s: string) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, href) => {
    const h = href === "PRIVACY.md" ? "/privacy" : href === "TERMS.md" ? "/terms" : href;
    return /^(\/|https:\/\/)/.test(h) ? `<a href="${h}">${text}</a>` : text;
  });
}

/** このリポジトリの文書で使う範囲(見出し・段落・箇条書き・表・コード)だけを変換する。 */
function render(md: string) {
  const out: string[] = [];
  const lines = md.replace(/<!--[\s\S]*?-->/g, "").split("\n");
  let list: "ul" | "ol" | null = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m: RegExpMatchArray | null;
    if (!l.trim()) { close(); continue; }
    if (l.startsWith("```")) {
      close(); const code: string[] = [];
      while (++i < lines.length && !lines[i].startsWith("```")) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`); continue;
    }
    if ((m = l.match(/^(#{1,3}) (.*)$/))) { close(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if (l.startsWith("|")) {
      close(); const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]); i--;
      const cells = (r: string) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push("<table><thead><tr>" + cells(head).map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead><tbody>" +
        body.map((r) => "<tr>" + cells(r).map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table>");
      continue;
    }
    if ((m = l.match(/^(?:- |(\d+)\. )(.*)$/))) {
      const kind = m[1] ? "ol" : "ul";
      if (list !== kind) { close(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline(m[2])}</li>`); continue;
    }
    close(); out.push(`<p>${inline(l)}</p>`);
  }
  close();
  return out.join("\n");
}

const page = (title: string, md: string) => new Response(
  `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>:root{color-scheme:light dark}body{margin:0;font:16px/1.8 system-ui,sans-serif;background:Canvas;color:CanvasText}main{max-width:760px;margin:0 auto;padding:32px 20px 64px}h1{font-size:28px}h2{font-size:20px;margin-top:2em}code{background:color-mix(in srgb,CanvasText 10%,transparent);padding:.1em .35em;border-radius:4px;font-size:.9em}pre{overflow:auto;padding:12px;border-radius:8px;background:color-mix(in srgb,CanvasText 8%,transparent)}pre code{background:none;padding:0}table{border-collapse:collapse;width:100%;display:block;overflow:auto}th,td{border:1px solid color-mix(in srgb,CanvasText 25%,transparent);padding:6px 10px;text-align:left;vertical-align:top}a{color:inherit}</style></head>
<body><main>${render(md)}</main></body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });

export const termsPage = () => page("利用規約 - discord-messageapi-bot", terms);
export const privacyPage = () => page("プライバシーポリシー - discord-messageapi-bot", privacy);
