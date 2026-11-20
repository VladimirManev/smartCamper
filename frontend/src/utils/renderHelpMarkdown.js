import { Marked } from "marked";

const marked = new Marked({ gfm: true });

marked.use({
  renderer: {
    html() {
      return "";
    },
  },
});

function rewriteLinks(html) {
  return html.replace(
    /<a href="([^"]*)">([\s\S]*?)<\/a>/g,
    (full, href, inner) => {
      if (/^https?:\/\//i.test(href)) {
        const escaped = href.replace(/"/g, "&quot;");
        return `<a href="${escaped}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
      }
      return inner;
    },
  );
}

export function renderHelpMarkdown(source) {
  const html = marked.parse(source || "");
  return rewriteLinks(html)
    .replace(/<table>/g, '<div class="help-doc__table-wrap"><table>')
    .replace(/<\/table>/g, "</table></div>");
}
