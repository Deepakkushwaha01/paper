import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  House,
  Clock3,
  Settings2,
  ChevronDown,
  Plus,
  FolderOpen,
  ArrowUpFromLine,
  MoreHorizontal,
  Menu,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  CheckSquare,
  Sparkles,
  Link2,
  ImagePlus,
  Minus,
  FileText,
  Download,
  FileCode2,
  FileSpreadsheet,
  X,
  ChevronRight,
  ChevronsUp,
  Pencil,
  Trash2,
  Copy,
  Smile,
  Star,
  Check,
  SearchX,
  FilePlus2,
  GripVertical,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  preservedContentClasses,
  sanitizeInlineStyle,
} from "./content-style-policy.js";
import { rankSearchEntries } from "./search-ranking.js";
import brandMark from "./assets/deepak-kushwaha-mark.svg";
import "./styles.css";

const AUTO_SAVE_KEY = "paper-auto-save-v1";
const CODE_LANGUAGES = [
  "plaintext",
  "javascript",
  "typescript",
  "c",
  "cpp",
  "csharp",
  "python",
  "java",
  "html",
  "css",
  "json",
  "sql",
  "bash",
  "powershell",
  "yaml",
  "xml",
  "graphql",
  "kotlin",
  "swift",
  "dockerfile",
  "go",
  "rust",
  "php",
  "ruby",
];
const uid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2);
const esc = (s = "") =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function markdown(html = "") {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const walk = (n) => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent;
    if (n.nodeType !== Node.ELEMENT_NODE) return "";
    const children = [...n.childNodes].map(walk).join("");
    const tag = n.tagName.toLowerCase();
    if (tag === "h1") return `# ${children}\n\n`;
    if (tag === "h2") return `## ${children}\n\n`;
    if (tag === "h3") return `### ${children}\n\n`;
    if (tag === "strong" || tag === "b") return `**${children}**`;
    if (tag === "em" || tag === "i") return `*${children}*`;
    if (tag === "u") return `<u>${children}</u>`;
    if (tag === "s" || tag === "strike") return `~~${children}~~`;
    if (tag === "a") return `[${children}](${n.getAttribute("href") || ""})`;
    if (tag === "img")
      return `![${n.getAttribute("alt") || "image"}](${n.getAttribute("src") || ""})`;
    if (tag === "li")
      return `${n.parentElement?.tagName === "OL" ? "1." : "-"} ${children}\n`;
    if (tag === "blockquote")
      return (
        children
          .trim()
          .split("\n")
          .map((x) => `> ${x}`)
          .join("\n") + "\n\n"
      );
    if (tag === "hr") return "---\n\n";
    if (tag === "pre") {
      const language = n.dataset.language ||
        n.querySelector("code")?.className.match(/(?:language|lang)-([\w#+.-]+)/)?.[1] ||
        "";
      return `\`\`\`${language}\n${n.textContent}\n\`\`\`\n\n`;
    }
    if (tag === "code") return `\`${children}\``;
    if (tag === "table") {
      const rows = [...n.querySelectorAll("tr")].map(
        (tr) =>
          "| " +
          [...tr.children].map((td) => td.textContent.trim()).join(" | ") +
          " |",
      );
      if (rows.length > 1)
        rows.splice(
          1,
          0,
          "| " +
            [...n.querySelector("tr").children].map(() => "---").join(" | ") +
            " |",
        );
      return rows.join("\n") + "\n\n";
    }
    if (tag === "br") return "\n";
    if (tag === "p" || tag === "div") return `${children}\n\n`;
    if (tag === "ul" || tag === "ol") return `${children}\n`;
    return children;
  };
  return [...doc.body.childNodes].map(walk).join("").trim() + "\n";
}
const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
function highlightCodeElement(code, language = "plaintext") {
  if (!code) return;
  const lang = String(language || "plaintext").toLowerCase(),
    pattern =
      /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b(?:as|async|await|break|case|catch|class|const|continue|default|do|else|enum|export|extends|false|finally|for|foreach|from|function|if|implements|import|in|interface|let|module|new|null|of|package|private|protected|public|return|static|super|switch|this|throw|true|try|typeof|using|var|void|while|yield|namespace|record|struct|select|where|group|order|by|into|join|on|def|elif|except|with|lambda|pass|not|and|or|is|None|self|print|raise|global|nonlocal|int|bool|string|object|decimal|Task|get|set)\b|[A-Za-z_$][\w$]*|[{}()[\].,;<>:=+\-!?])/g;
  if (lang === "plaintext") {
    code.textContent = code.textContent;
    return;
  }
  const fragment = document.createDocumentFragment();
  let cursor = 0,
    match;
  while ((match = pattern.exec(code.textContent))) {
    if (match.index > cursor)
      fragment.append(document.createTextNode(code.textContent.slice(cursor, match.index)));
    const token = match[0],
      span = document.createElement("span");
    span.className =
      token.startsWith("//") || token.startsWith("/*")
        ? "tok-comment"
        : /^[\"'`]/.test(token)
          ? "tok-string"
          : /^\d/.test(token)
            ? "tok-number"
            : /^[{}()[\].,;<>:=+\-!?]/.test(token)
              ? "tok-punctuation"
                : /^(?:as|async|await|break|case|catch|class|const|continue|default|do|else|enum|export|extends|false|finally|for|foreach|from|function|if|implements|import|in|interface|let|module|new|null|of|package|private|protected|public|return|static|super|switch|this|throw|true|try|typeof|using|var|void|while|yield|namespace|record|struct|select|where|group|order|by|into|join|on|def|elif|except|with|lambda|pass|not|and|or|is|None|self|print|raise|global|nonlocal|int|bool|string|object|decimal|Task|get|set)$/i.test(token)
                  ? "tok-keyword"
                  : /^[A-Z_$][\w$]*$/.test(token)
                    ? "tok-type"
                    : "tok-identifier";
    span.textContent = token;
    fragment.append(span);
    cursor = pattern.lastIndex;
  }
  if (cursor < code.textContent.length)
    fragment.append(document.createTextNode(code.textContent.slice(cursor)));
  code.classList.add(`language-${lang}`);
  code.replaceChildren(fragment);
}
function normalizeGeminiTimelines(root) {
  const doc = root.ownerDocument || root,
    body = root.body || root;
  const isStep = (step) => {
    const hasNumber = [...step.querySelectorAll("div")].some(
        (node) =>
          !node.children.length &&
          /^\d{1,2}$/.test(node.textContent.trim()),
      ),
      hasTitle = [...step.querySelectorAll("div")].some(
        (node) =>
          !node.children.length &&
          node.textContent.trim().length > 3 &&
          !/^\d{1,2}$/.test(node.textContent.trim()),
      );
    return hasNumber && hasTitle && step.querySelector("p");
  };
  [...body.querySelectorAll("div")].forEach((container) => {
    const children = [...container.children],
      steps = children.filter((child) => child.tagName === "DIV" && isStep(child));
    if (steps.length < 3 || steps.length < children.length * 0.75) return;
    const timeline = doc.createElement("ol");
    timeline.className = "gemini-timeline";
    steps.forEach((step) => {
      const number = [...step.querySelectorAll("div")].find(
          (node) =>
            !node.children.length &&
            /^\d{1,2}$/.test(node.textContent.trim()),
        )?.textContent.trim(),
        title = [...step.querySelectorAll("div")].find(
          (node) =>
            !node.children.length &&
            node.textContent.trim().length > 3 &&
            !/^\d{1,2}$/.test(node.textContent.trim()),
        )?.textContent.trim(),
        item = doc.createElement("li"),
        heading = doc.createElement("h3");
      heading.textContent = title || `Step ${number || ""}`;
      item.append(heading);
      step.querySelectorAll("p").forEach((sourceParagraph) => {
        const paragraph = sourceParagraph.cloneNode(true),
          firstContent = [...paragraph.childNodes].find(
            (node) =>
              node.nodeType !== Node.TEXT_NODE || node.textContent.trim(),
          );
        if (
          firstContent?.nodeType === Node.ELEMENT_NODE &&
          new RegExp(`^\\s*${number}\\s*[.)]`).test(firstContent.textContent)
        )
          firstContent.remove();
        while (
          paragraph.firstChild?.nodeType === Node.TEXT_NODE &&
          !paragraph.firstChild.textContent.trim()
        )
          paragraph.firstChild.remove();
        if (paragraph.textContent.trim()) item.append(paragraph);
      });
      timeline.append(item);
    });
    steps[0].replaceWith(timeline);
    steps.slice(1).forEach((step) => step.remove());
  });
}
function markdownToHtml(source) {
  const inline = (value) =>
    escapeHtml(value)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/__(.+?)__/g, "<strong>$1</strong>")
      .replace(/~~(.+?)~~/g, "<s>$1</s>")
      .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  const lines = source.replace(/\r/g, "").split("\n"),
    out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^```/.test(line)) {
      const language = line.slice(3).trim().split(/\s/)[0],
        code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(
        `<pre${language ? ` data-language="${escapeHtml(language)}"` : ""}><code${language ? ` class="language-${escapeHtml(language)}"` : ""}>${escapeHtml(code.join("\n"))}</code></pre>`,
      );
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      out.push(
        `<h${Math.min(heading[1].length, 3)}>${inline(heading[2])}</h${Math.min(heading[1].length, 3)}>`,
      );
      i++;
      continue;
    }
    if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const group = [];
      while (i < lines.length && /^>\s?/.test(lines[i]))
        group.push(inline(lines[i++].replace(/^>\s?/, "")));
      out.push(`<blockquote><p>${group.join("<br>")}</p></blockquote>`);
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line),
        tag = ordered ? "ol" : "ul",
        items = [];
      while (
        i < lines.length &&
        (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]))
      ) {
        let text = lines[i++].replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/, "");
        const task = text.match(/^\[([ xX])\]\s*(.*)$/);
        items.push(
          `<li>${task ? `<input type="checkbox" ${task[1].toLowerCase() === "x" ? "checked" : ""}> ${inline(task[2])}` : inline(text)}</li>`,
        );
      }
      out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])
    ) {
      const parseRow = (s) =>
        s
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((x) => x.trim());
      const head = parseRow(lines[i++]);
      i++;
      const body = [];
      while (i < lines.length && lines[i].includes("|"))
        body.push(parseRow(lines[i++]));
      out.push(
        `<table><thead><tr>${head.map((x) => `<th>${inline(x)}</th>`).join("")}</tr></thead><tbody>${body.map((row) => `<tr>${head.map((_, n) => `<td>${inline(row[n] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`,
      );
      continue;
    }
    const para = [inline(line)];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+\.\s+|\s*(---+|___+|\*\*\*+)\s*$)/.test(
        lines[i],
      )
    )
      para.push(inline(lines[i++]));
    out.push(`<p>${para.join("<br>")}</p>`);
  }
  return out.join("");
}
const safePath = (path) => {
  const parts = [];
  for (const part of path.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
};
function sanitizeImportedHtml(source, readOnly = false, preserveTextFormatting = false) {
  const doc = new DOMParser().parseFromString(source, "text/html"),
    allowed = new Set([
      "P",
      "DIV",
      "BR",
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "UL",
      "OL",
      "LI",
      "STRONG",
      "B",
      "EM",
      "I",
      "U",
      "S",
      "DEL",
      "SPAN",
      "FONT",
      "MARK",
      "A",
      "BLOCKQUOTE",
      "PRE",
      "CODE",
      "HR",
      "IMG",
      "FIGURE",
      "FIGCAPTION",
      "TABLE",
      "THEAD",
      "TBODY",
      "TR",
      "TH",
      "TD",
      "INPUT",
      "DETAILS",
      "SUMMARY",
    ]);
  if (preserveTextFormatting) normalizeGeminiTimelines(doc);
  const clean = (node, insideToggle = false, insideCode = false) => {
    if (node.nodeType === Node.TEXT_NODE)
      return document.createTextNode(node.textContent);
    if (node.nodeType !== Node.ELEMENT_NODE)
      return document.createDocumentFragment();
    const tag = node.tagName,
      isToggleContent =
        tag === "DIV" && node.classList.contains("toggle-content"),
      normalizeText =
        !preserveTextFormatting &&
        (insideToggle || isToggleContent) &&
        !insideCode &&
        tag !== "PRE" &&
        tag !== "CODE";
    if (
      [
        "SCRIPT",
        "STYLE",
        "IFRAME",
        "OBJECT",
        "EMBED",
        "FORM",
        "SVG",
        "VIDEO",
        "AUDIO",
      ].includes(tag)
    )
      return document.createDocumentFragment();
    const preserveCode = insideCode || tag === "PRE" || tag === "CODE";
    const children = [...node.childNodes].map((child) =>
      clean(child, insideToggle || isToggleContent, preserveCode),
    );
    if (!allowed.has(tag)) {
      const fragment = document.createDocumentFragment();
      children.forEach((child) => fragment.append(child));
      return fragment;
    }
    const element = document.createElement(tag.toLowerCase());
    for (const attr of [
      "href",
      "src",
      "alt",
      "title",
      "width",
      "height",
      "colspan",
      "rowspan",
      "lang",
      "data-language",
      "color",
      "class",
    ]) {
      const value = node.getAttribute(attr);
      if (value !== null) {
        if (
          (attr === "href" || attr === "src") &&
          /^\s*javascript:/i.test(value)
        )
          continue;
        if (
          attr === "color" &&
          (normalizeText || !/^(#[\da-f]{3,8}|[a-z]+)$/i.test(value))
        )
          continue;
        if (attr === "class") {
          const safe = value
            .split(/\s+/)
            .filter(
              (name) =>
                preservedContentClasses.includes(name) ||
                (insideCode && /^tok-(?:comment|string|number|keyword|punctuation|type|identifier)$/.test(name)) ||
                ((tag === "PRE" || tag === "CODE") &&
                  /^(?:language|lang)-[a-z0-9#+.-]{1,32}$/i.test(name)),
            );
          if (safe.length) element.className = safe.join(" ");
          continue;
        }
        if (
          (attr === "lang" || attr === "data-language") &&
          !/^[a-z0-9#+.-]{1,32}$/i.test(value)
        )
          continue;
        element.setAttribute(attr, value);
      }
    }
    const style = sanitizeInlineStyle(node.getAttribute("style") || "", {
      normalizeText,
    });
    if (style) element.setAttribute("style", style);
    if (tag === "DETAILS" && node.open) element.setAttribute("open", "");
    if (tag === "INPUT") {
      element.type = "checkbox";
      if (node.checked || node.hasAttribute("checked"))
        element.setAttribute("checked", "");
      if (readOnly) element.disabled = true;
    }
    children.forEach((child) => element.append(child));
    return element;
  };
  const root = document.createElement("div");
  [...doc.body.childNodes].map(clean).forEach((node) => root.append(node));
  return root.innerHTML;
}
const fileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
async function unzipNotionExport(file) {
  const buffer = await file.arrayBuffer(),
    view = new DataView(buffer),
    bytes = new Uint8Array(buffer);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw Error("This ZIP file could not be read");
  const count = view.getUint16(end + 10, true),
    directoryOffset = view.getUint32(end + 16, true),
    decoder = new TextDecoder();
  let offset = directoryOffset;
  const files = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50)
      throw Error("This ZIP file has an unsupported directory format");
    const method = view.getUint16(offset + 10, true),
      compressedSize = view.getUint32(offset + 20, true),
      nameLength = view.getUint16(offset + 28, true),
      extraLength = view.getUint16(offset + 30, true),
      commentLength = view.getUint16(offset + 32, true),
      localOffset = view.getUint32(offset + 42, true);
    const path = safePath(
      decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLength)),
    );
    offset += 46 + nameLength + extraLength + commentLength;
    if (!path || path.endsWith("/")) continue;
    const localNameLength = view.getUint16(localOffset + 26, true),
      localExtraLength = view.getUint16(localOffset + 28, true),
      dataOffset = localOffset + 30 + localNameLength + localExtraLength,
      compressed = bytes.slice(dataOffset, dataOffset + compressedSize);
    let content;
    if (method === 0) content = compressed;
    else if (method === 8 && "DecompressionStream" in window) {
      const stream = new Blob([compressed])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } else
      throw Error("This ZIP uses a compression type this browser cannot open");
    const name = path.split("/").at(-1),
      ext = name.split(".").at(-1).toLowerCase(),
      type = /\.html?$/i.test(name)
        ? "text/html"
        : /\.md$/i.test(name)
          ? "text/markdown"
          : ext === "svg"
            ? "image/svg+xml"
            : ["png", "jpeg", "jpg", "gif", "webp"].includes(ext)
              ? `image/${ext === "jpg" ? "jpeg" : ext}`
              : "application/octet-stream",
      item = new File([content], name, { type });
    Object.defineProperty(item, "webkitRelativePath", { value: path });
    files.push(item);
  }
  return files;
}
function download(name, data, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function App() {
  const [workspaces, setWorkspaces] = useState({ workspaces: [] });
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const activeWorkspace = workspaces.workspaces.find((item) => item.id === activeWorkspaceId);
  const orderedWorkspaces = [...workspaces.workspaces].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  const [data, setData] = useState({ pages: [], currentId: null, favorites: [] });
  const { pages, currentId, favorites = [] } = data;
  const [query, setQuery] = useState(""),
    [searchOpen, setSearchOpen] = useState(false),
    [modal, setModal] = useState(""),
    [toast, setToast] = useState(""),
    [publishing, setPublishing] = useState(false),
    [publishProgress, setPublishProgress] = useState(0),
    [publishPhase, setPublishPhase] = useState(""),
    [mobileOpen, setMobileOpen] = useState(false),
    [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false),
    [sidebarWidth, setSidebarWidth] = useState(() => Number(localStorage.getItem("paper-sidebar-width")) || 248),
    [saved, setSaved] = useState(true),
    [codeLanguage, setCodeLanguage] = useState("javascript"),
    [autoSave, setAutoSave] = useState(() => {
      try {
        return localStorage.getItem(AUTO_SAVE_KEY) !== "false";
      } catch {
        return true;
      }
    }),
    [repoAvailable, setRepoAvailable] = useState(true),
    [selectionBar, setSelectionBar] = useState(null),
    [colorOpen, setColorOpen] = useState(false),
    [collapsed, setCollapsed] = useState([]),
    [dragId, setDragId] = useState(null),
    [dropHint, setDropHint] = useState(null),
    [favoriteDragId, setFavoriteDragId] = useState(null),
    [favoriteDropHint, setFavoriteDropHint] = useState(null),
    [favoritesCollapsed, setFavoritesCollapsed] = useState(false),
    [historyVersion, setHistoryVersion] = useState(0);
  const editorRef = useRef(null),
    titleRef = useRef(null),
    imageRef = useRef(null),
    importRef = useRef(null),
    importFolderRef = useRef(null),
    saveTimer = useRef(null),
    contentSaveTimer = useRef(null),
    savedRange = useRef(null),
    bootRef = useRef(false),
    userEditedRef = useRef(false),
    editorDirtyPageIdRef = useRef(null),
    saveVersionRef = useRef(0),
    historyRef = useRef({ pageId: null, undo: [], redo: [] }),
    currentIdRef = useRef(currentId),
    updateEditorHtmlRef = useRef(null);
  currentIdRef.current = currentId;
  const current = pages.find((p) => p.id === currentId);
  const favoritePages = favorites.map((id) => pages.find((page) => page.id === id)).filter(Boolean);
  const publishMatch = window.location.pathname.match(
      /^\/publish(?:\/([^/]+))?\/?$/,
    ),
    isPublishRoute = Boolean(publishMatch),
    publishPage = publishMatch?.[1]
      ? pages.find((page) => page.id === decodeURIComponent(publishMatch[1]))
      : current;

  const saveRepository = async (next, targetWorkspace = activeWorkspace, selectedWorkspaceId = activeWorkspaceId) => {
    const response = await fetch("/api/workspace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...next,
        workspaceId: targetWorkspace?.id || selectedWorkspaceId,
        workspaceName: targetWorkspace?.name || "Workspace",
        workspaceDescription: targetWorkspace?.description || "Workspace",
        workspaceCreatedAt: targetWorkspace?.createdAt ?? 0,
        activeWorkspaceId: selectedWorkspaceId,
      }),
    });
    if (!response.ok) throw new Error("Could not save to this repository");
  };
  const persist = (next) => {
    const shouldSave = next.pages !== data.pages || next.favorites !== data.favorites;
    const saveVersion = ++saveVersionRef.current;
    userEditedRef.current = true;
    setData(next);
    setWorkspaces((previous) => {
      return {
        ...previous,
        activeId: activeWorkspaceId,
        lastActiveWorkspaceId: activeWorkspaceId,
        workspaces: previous.workspaces.map((item) =>
          item.id === activeWorkspaceId ? { ...item, data: next } : item,
        ),
      };
    });
    if (!shouldSave) return;
    setSaved(false);
    if (!autoSave) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await saveRepository(next);
        if (saveVersion === saveVersionRef.current) {
          setRepoAvailable(true);
          setSaved(true);
        }
      } catch {
        if (saveVersion === saveVersionRef.current) {
          setRepoAvailable(false);
          setSaved(false);
          setToast(
            "Could not save to this repo. Start the app with npm run dev.",
          );
        }
      }
    }, 1000);
  };
  const saveChanges = async ({ notify = true } = {}) => {
    clearTimeout(contentSaveTimer.current);
    clearTimeout(saveTimer.current);
    const saveVersion = ++saveVersionRef.current;
    const editorChanged = Boolean(current && editorDirtyPageIdRef.current === current.id && editorRef.current && editorRef.current.innerHTML !== current.html);
    const next =
      editorChanged
        ? {
            ...data,
            pages: pages.map((page) =>
              page.id === current.id
                ? {
                    ...page,
                    html: editorRef.current.innerHTML,
                    updatedAt: Date.now(),
                  }
                : page,
            ),
          }
        : data;
    if (!editorChanged && JSON.stringify(next) === JSON.stringify(data)) {
      if (!saved || !repoAvailable) {
        try {
          await saveRepository(next);
          setRepoAvailable(true);
          setSaved(true);
        } catch {
          setRepoAvailable(false);
          setSaved(false);
          if (notify) setToast("Could not save to this repo. Start the app with npm run dev.");
          return false;
        }
      }
      setSaved(true);
      if (notify) setToast("Everything is up to date");
      editorDirtyPageIdRef.current = null;
      return true;
    }
    userEditedRef.current = true;
    setData(next);
    const updatedWorkspaces = {
      ...workspaces,
      activeId: activeWorkspaceId,
      lastActiveWorkspaceId: activeWorkspaceId,
      workspaces: workspaces.workspaces.map((item) =>
        item.id === activeWorkspaceId ? { ...item, data: next } : item,
      ),
    };
    setWorkspaces(updatedWorkspaces);
    setSaved(false);
    try {
      await saveRepository(next);
      if (saveVersion === saveVersionRef.current) {
        setRepoAvailable(true);
        setSaved(true);
        if (notify) setToast("Changes saved");
        editorDirtyPageIdRef.current = null;
      }
      return true;
    } catch {
      if (saveVersion === saveVersionRef.current) {
        setRepoAvailable(false);
        setSaved(false);
        if (notify)
          setToast("Could not save to this repo. Start the app with npm run dev.");
      }
      return false;
    }
  };
  const setAutoSaveMode = (enabled) => {
    setAutoSave(enabled);
    try {
      localStorage.setItem(AUTO_SAVE_KEY, String(enabled));
    } catch {}
    if (!enabled) {
      saveVersionRef.current++;
      clearTimeout(saveTimer.current);
      clearTimeout(contentSaveTimer.current);
      if (current && editorRef.current && editorDirtyPageIdRef.current === current.id && editorRef.current.innerHTML !== current.html) {
        const next = {
          ...data,
          pages: pages.map((page) =>
            page.id === current.id
              ? {
                  ...page,
                  html: editorRef.current.innerHTML,
                  updatedAt: Date.now(),
                }
              : page,
          ),
        };
        userEditedRef.current = true;
        setData(next);
        setSaved(false);
      }
      editorDirtyPageIdRef.current = null;
      return;
    }
    void saveChanges({ notify: false });
  };
  useEffect(() => {
    if (!activeWorkspaceId && workspaces.workspaces.length > 1)
      setModal("chooseWorkspace");
  }, [activeWorkspaceId, workspaces.workspaces.length]);
  useEffect(() => {
    if (bootRef.current) return;
    bootRef.current = true;
    const load = async () => {
      try {
        const listResponse = await fetch('/api/workspaces')
        if (!listResponse.ok) throw new Error('Could not list workspaces')
        const listed = await listResponse.json()
        if (!Array.isArray(listed) || !listed.length) throw new Error('No workspaces found')
        const requestedId = new URLSearchParams(window.location.search).get('workspaceId')
        const selected = listed.find((item) => item.id === requestedId)
          || (listed.length === 1 ? listed[0] : null)
        if (!selected) {
          setWorkspaces({ activeId: null, workspaces: listed })
          setModal('chooseWorkspace')
          setRepoAvailable(true)
          setSaved(true)
          return
        }
        const response = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(selected.id)}`)
        if (!response.ok) throw new Error('Could not load workspace')
        const workspace = await response.json()
        if (!Array.isArray(workspace.pages)) throw new Error('Invalid workspace data')
        const requestedPageId = new URLSearchParams(window.location.search).get('pageId')
        const next = {
          ...workspace,
          currentId: workspace.pages.some((page) => page.id === requestedPageId)
            ? requestedPageId
            : workspace.pages.some((page) => page.id === workspace.currentId)
              ? workspace.currentId
              : workspace.pages[0]?.id || null,
        }
        setWorkspaces({ activeId: selected.id, workspaces: listed.map((item) => item.id === selected.id ? { ...item, data: next } : item) })
        setActiveWorkspaceId(selected.id)
        setData(next)
        setRepoAvailable(true)
        setSaved(true)
      } catch {
        setRepoAvailable(false)
        setToast('Could not load workspace data. Start the app with npm run dev.')
      } finally {
        setWorkspaceReady(true)
      }
    }
    void load()
  }, []);
  useEffect(() => {
    editorDirtyPageIdRef.current = null;
    if (
      current &&
      editorRef.current &&
      editorRef.current.innerHTML !== current.html
    ) {
      editorRef.current.innerHTML = current.html || "";
      normalizeGeminiTimelines(editorRef.current);
    }
    historyRef.current = { pageId: currentId, undo: [], redo: [] };
    setHistoryVersion((version) => version + 1);
  }, [currentId, current?.html]);
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey,
        key = e.key.toLowerCase(),
        inEditor = editorRef.current?.contains(document.activeElement);
      if (mod && key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (
        mod &&
        (key === "z" || (e.ctrlKey && key === "y")) &&
        inEditor
      ) {
        e.preventDefault();
        const redo = key === "y" || e.shiftKey;
        if (!performHistory(redo)) document.execCommand(redo ? "redo" : "undo");
      }
      if (e.key === "Escape") {
        setModal("");
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    const onSelection = () => {
      const sel = window.getSelection();
      if (
        !sel ||
        sel.isCollapsed ||
        !sel.rangeCount ||
        !editorRef.current?.contains(sel.anchorNode)
      ) {
        setSelectionBar(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      const width = Math.min(294, window.innerWidth - 24),
        height = Math.min(470, window.innerHeight * 0.76),
        rightSpace = window.innerWidth - rect.right - 12,
        leftSpace = rect.left - 12;
      let left, top;
      if (rightSpace >= width) {
        left = rect.right + 10;
        top = rect.top + rect.height / 2 - height / 2;
      } else if (leftSpace >= width) {
        left = rect.left - width - 10;
        top = rect.top + rect.height / 2 - height / 2;
      } else {
        left = Math.max(
          12,
          Math.min(
            window.innerWidth - width - 12,
            rect.left + rect.width / 2 - width / 2,
          ),
        );
        top = rect.top - height - 10;
        if (top < 8)
          top = Math.min(window.innerHeight - height - 8, rect.bottom + 10);
      }
      setSelectionBar({
        left: Math.max(8, Math.min(window.innerWidth - width - 8, left)),
        top: Math.max(8, Math.min(window.innerHeight - height - 8, top)),
      });
      savedRange.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", onSelection);
    window.addEventListener("scroll", onSelection, true);
    return () => {
      document.removeEventListener("selectionchange", onSelection);
      window.removeEventListener("scroll", onSelection, true);
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 2500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const updatePage = (id, patch) => {
    const next = {
      ...data,
      pages: pages.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p,
      ),
    };
    persist(next);
  };
  const updateEditorHtml = (id, html, syncEdit = null) => {
    editorDirtyPageIdRef.current = id;
    const updatedHtml = html;
    const nextPages = pages.map((page) => {
      let pageHtml = page.id === id ? updatedHtml : page.html,
        changed = page.id === id;
      if (syncEdit) {
        const doc = new DOMParser().parseFromString(
          pageHtml || "",
          "text/html",
        );
        for (const block of doc.querySelectorAll("[data-sync-id]"))
          if (block.getAttribute("data-sync-id") === syncEdit.id) {
            const content = block.querySelector(".synced-content") || block;
            content.innerHTML = syncEdit.html;
            changed = true;
          }
        if (page.id !== id && changed) pageHtml = doc.body.innerHTML;
      }
      return changed
        ? { ...page, html: pageHtml, updatedAt: Date.now() }
        : page;
    });
    persist({ ...data, pages: nextPages });
  };
  updateEditorHtmlRef.current = updateEditorHtml;
  const recordUndo = () => {
    const editor = editorRef.current;
    if (!editor || !current) return;
    let history = historyRef.current;
    if (history.pageId !== current.id)
      history = historyRef.current = { pageId: current.id, undo: [], redo: [] };
    const html = editor.innerHTML,
      wasEmpty = history.undo.length === 0,
      hadRedo = history.redo.length > 0;
    if (history.undo.at(-1)?.html !== html) history.undo.push({ html });
    if (history.undo.length > 100) history.undo.shift();
    history.redo = [];
    if (wasEmpty || hadRedo) setHistoryVersion((version) => version + 1);
  };
  const performHistory = (redo) => {
    const history = historyRef.current,
      id = currentIdRef.current,
      editor = editorRef.current;
    if (history.pageId !== id || !editor) return false;
    const from = redo ? history.redo : history.undo,
      to = redo ? history.undo : history.redo,
      target = from.pop();
    if (!target) return false;
    to.push({ html: editor.innerHTML });
    clearTimeout(contentSaveTimer.current);
    editor.innerHTML = target.html;
    updateEditorHtmlRef.current?.(id, editor.innerHTML);
    setSelectionBar(null);
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    editor.focus();
    setHistoryVersion((version) => version + 1);
    return true;
  };
  const createPage = (parentId = null, template = "") => {
    const templates = {
      meeting:
        "<h2>Meeting details</h2><p><b>Date:</b> </p><p><b>Attendees:</b> </p><h2>Notes</h2><ul><li></li></ul><h2>Action items</h2><ul><li></li></ul>",
      journal:
        "<p><b>Today I am grateful for…</b></p><p></p><h2>What is on my mind?</h2><p></p><h2>One thing I want to do today</h2><p></p>",
      project:
        "<p><b>Project:</b> </p><p><b>Owner:</b> </p><h2>Overview</h2><p>What are we making, and why?</p><h2>Goals</h2><ul><li></li></ul><h2>Next steps</h2><ul><li></li></ul>",
    };
    const p = {
      id: uid(),
      title: "",
      icon: "✳",
      parentId,
      html: templates[template] || "<p><br></p>",
      updatedAt: Date.now(),
      cover: "",
    };
    const next = { ...data, pages: [...pages, p], currentId: p.id };
    persist(next);
    if (parentId) setCollapsed((value) => value.filter((id) => id !== parentId));
    setMobileOpen(false);
    setTimeout(() => titleRef.current?.focus(), 30);
  };
  const deletePage = (id) => {
    if (!confirm("Delete this page and all of its subpages?")) return;
    const remove = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      pages.forEach((p) => {
        if (remove.has(p.parentId) && !remove.has(p.id)) {
          remove.add(p.id);
          changed = true;
        }
      });
    }
    const remaining = pages.filter((p) => !remove.has(p.id));
    const next = {
      ...data,
      pages: remaining,
      currentId: remaining[0]?.id || null,
    };
    persist(next);
    setModal("");
    setToast("Page deleted");
  };
  const setCurrent = (id) => {
    persist({ ...data, currentId: id });
    setMobileOpen(false);
    setSearchOpen(false);
  };
  const switchWorkspace = async (workspace) => {
    if (workspace.id === activeWorkspaceId) {
      setWorkspaceMenuOpen(false);
      return;
    }
    if (!activeWorkspaceId) {
      const updated = { ...workspaces, activeId: workspace.id, lastActiveWorkspaceId: workspace.id };
      setWorkspaces(updated);
      setActiveWorkspaceId(workspace.id);
      setModal("");
      const response = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspace.id)}`);
      if (!response.ok) { setRepoAvailable(false); return; }
      const next = await response.json();
      setData(next);
      setWorkspaces({ ...updated, workspaces: updated.workspaces.map((item) => item.id === workspace.id ? { ...item, data: next } : item) });
      setSaved(true);
      return;
    }
    const editorHtml = current && editorRef.current ? editorRef.current.innerHTML : null;
    const currentPageChanged = Boolean(current && editorDirtyPageIdRef.current === current.id && editorHtml !== current.html);
    const oldData = currentPageChanged ? {
      ...data,
      pages: pages.map((page) => page.id === current.id ? { ...page, html: editorHtml, updatedAt: Date.now() } : page),
    } : data;
    try {
      clearTimeout(saveTimer.current);
      if (!saved || currentPageChanged || JSON.stringify(oldData) !== JSON.stringify(data))
        await saveRepository(oldData, activeWorkspace, activeWorkspaceId);
      const response = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspace.id)}`);
      if (!response.ok) throw new Error('Could not load workspace');
      const next = await response.json();
      const updated = {
        ...workspaces,
        activeId: workspace.id,
        workspaces: workspaces.workspaces.map((item) => item.id === activeWorkspaceId ? { ...item, data: oldData } : item).map((item) => item.id === workspace.id ? { ...item, data: next } : item),
      };
      setWorkspaces(updated);
      setActiveWorkspaceId(workspace.id);
      setData(next);
      setSaved(true);
      setWorkspaceMenuOpen(false);
      setMobileOpen(false);
      const url = new URL(window.location.href);
      url.searchParams.set('workspaceId', workspace.id);
      window.history.replaceState(null, '', url);
      setRepoAvailable(true);
      setTimeout(() => {
        const nextPage = next.pages.find((page) => page.id === next.currentId);
        if (nextPage && editorRef.current) editorRef.current.innerHTML = nextPage.html || "";
      }, 0);
    } catch { setRepoAvailable(false); }
  };
  const renameWorkspace = async (workspace) => {
    const name = window.prompt("Rename workspace", workspace.name)?.trim();
    if (!name || name === workspace.name) return;
    try {
      const response = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspace.id)}`);
      if (!response.ok) throw new Error('Could not load workspace');
      const data = await response.json();
      const renamed = { ...workspace, name, data };
      await saveRepository(data, renamed, activeWorkspaceId);
      const updated = { ...workspaces, workspaces: workspaces.workspaces.map((item) => item.id === workspace.id ? { ...renamed, data: item.id === activeWorkspaceId ? data : undefined } : item) };
      setWorkspaces(updated);
      setWorkspaceMenuOpen(false);
      setRepoAvailable(true);
    } catch { setRepoAvailable(false); setToast('Could not rename workspace in this repo.'); }
  };
  const deleteWorkspace = async (workspace) => {
    if (workspaces.workspaces.length < 2) {
      setToast("Keep at least one workspace");
      return;
    }
    if (!window.confirm(`Delete “${workspace.name}” and all its pages? This cannot be undone.`)) return;
    const remaining = workspaces.workspaces.filter((item) => item.id !== workspace.id);
    const switchToNext = workspace.id === activeWorkspaceId || !activeWorkspaceId;
    let nextActive = switchToNext
      ? [...remaining].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))[0]
      : activeWorkspace;
    try {
      if (switchToNext) {
        const nextResponse = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(nextActive.id)}`);
        if (!nextResponse.ok) throw new Error('Could not load workspace');
        nextActive = { ...nextActive, data: await nextResponse.json() };
      }
      const response = await fetch(`/api/workspace?workspaceId=${encodeURIComponent(workspace.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      const updated = { activeId: switchToNext ? nextActive.id : activeWorkspaceId, workspaces: remaining.map((item) => item.id === nextActive.id ? nextActive : item) };
      setWorkspaces(updated);
      setWorkspaceMenuOpen(false);
      if (switchToNext) {
        setActiveWorkspaceId(nextActive.id);
        setData(nextActive.data);
      }
      setRepoAvailable(true);
      setToast(`Deleted ${workspace.name}`);
    } catch { setRepoAvailable(false); setToast("Could not delete workspace from this repo."); }
  };
  const createWorkspace = () => {
    const name = window.prompt("Workspace name", "Blog");
    if (!name?.trim()) return;
    const workspace = {
      id: uid(),
      name: name.trim(),
      description: "Workspace",
      createdAt: Date.now(),
      data: { pages: [], currentId: null, favorites: [] },
    };
    const updated = {
      activeId: workspace.id,
      lastActiveWorkspaceId: workspace.id,
      workspaces: [...workspaces.workspaces, workspace],
    };
    setWorkspaces(updated);
    setActiveWorkspaceId(workspace.id);
    setData(workspace.data);
    userEditedRef.current = true;
    setSaved(true);
    setWorkspaceMenuOpen(false);
    saveRepository(workspace.data, workspace, workspace.id).then(() => setRepoAvailable(true)).catch(() => setRepoAvailable(false));
  };
  const getDescendants = (id) => {
    const found = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      pages.forEach((page) => {
        if (found.has(page.parentId) && !found.has(page.id)) {
          found.add(page.id);
          changed = true;
        }
      });
    }
    return found;
  };
  const allowDrop = (sourceId, targetId, mode) => {
    if (!sourceId) return false;
    if (!targetId) return true;
    if (sourceId === targetId) return false;
    const descendants = getDescendants(sourceId);
    if (descendants.has(targetId)) return false;
    const parentId =
      mode === "inside"
        ? targetId
        : pages.find((page) => page.id === targetId)?.parentId;
    return !parentId || !descendants.has(parentId);
  };
  const movePage = (sourceId, targetId, mode) => {
    const source = pages.find((page) => page.id === sourceId);
    if (!source || !allowDrop(sourceId, targetId, mode)) return;
    const nextPages = pages.filter((page) => page.id !== sourceId),
      target = pages.find((page) => page.id === targetId);
    const parentId =
      mode === "root"
        ? null
        : mode === "inside"
          ? targetId
          : (target?.parentId ?? null);
    const moved = { ...source, parentId, updatedAt: Date.now() };
    let insertAt = nextPages.length;
    if (mode === "before" || mode === "after") {
      const targetIndex = nextPages.findIndex((page) => page.id === targetId);
      insertAt = Math.max(0, targetIndex + (mode === "after" ? 1 : 0));
    } else if (mode === "inside") {
      const childIndexes = nextPages
        .map((page, index) => (page.parentId === targetId ? index : -1))
        .filter((index) => index >= 0);
      insertAt = childIndexes.length
        ? childIndexes.at(-1) + 1
        : nextPages.findIndex((page) => page.id === targetId) + 1;
    } else {
      const roots = nextPages
        .map((page, index) => (page.parentId === null ? index : -1))
        .filter((index) => index >= 0);
      insertAt = roots.length ? roots.at(-1) + 1 : 0;
    }
    nextPages.splice(insertAt, 0, moved);
    persist({ ...data, pages: nextPages });
    if (mode === "inside")
      setCollapsed((value) => value.filter((id) => id !== targetId));
    setToast(
      mode === "root"
        ? "Moved to top level"
        : mode === "inside"
          ? `Moved under ${target?.title || "page"}`
          : "Page order updated",
    );
  };
  const moveFavorite = (sourceId, targetId, afterTarget) => {
    if (!sourceId || sourceId === targetId || !favorites.includes(sourceId)) return;
    const nextFavorites = favorites.filter((id) => id !== sourceId);
    const targetIndex = nextFavorites.indexOf(targetId);
    if (targetIndex < 0) return;
    nextFavorites.splice(targetIndex + (afterTarget ? 1 : 0), 0, sourceId);
    persist({ ...data, favorites: nextFavorites });
    setFavoriteDragId(null);
    setFavoriteDropHint(null);
  };
  const onRowDragOver = (event, page) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect(),
      ratio = (event.clientY - rect.top) / rect.height,
      mode = ratio < 0.25 ? "before" : ratio > 0.75 ? "after" : "inside",
      sourceId = event.dataTransfer.getData("text/plain") || dragId;
    if (!allowDrop(sourceId, page.id, mode)) {
      setDropHint(null);
      return;
    }
    event.dataTransfer.dropEffect = "move";
    setDropHint({ id: page.id, mode });
  };
  const tree = (parentId = null, depth = 0) =>
    pages
      .filter((p) => p.parentId === parentId)
      .map((p) => {
        const hasChildren = pages.some((child) => child.parentId === p.id),
          isCollapsed = collapsed.includes(p.id),
          isFavorite = favorites.includes(p.id),
          hint = dropHint?.id === p.id ? dropHint.mode : "";
        return (
          <div key={p.id}>
            <div
              className={`page-row ${p.id === currentId ? "active" : ""} ${hint ? `drop-${hint}` : ""} ${dragId === p.id ? "is-dragging" : ""}`}
              style={{ paddingLeft: 8 + depth * 14 }}
              onDragOver={(event) => onRowDragOver(event, p)}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setDropHint(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                const mode = dropHint?.id === p.id ? dropHint.mode : "inside";
                movePage(
                  event.dataTransfer.getData("text/plain") || dragId,
                  p.id,
                  mode,
                );
                setDragId(null);
                setDropHint(null);
              }}
            >
              <button
                className="drag-grip"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", p.id);
                  event.dataTransfer.effectAllowed = "move";
                  setDragId(p.id);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDropHint(null);
                }}
                title="Drag to move page"
                aria-label={`Drag ${p.title || "Untitled"} page`}
              >
                <GripVertical size={13} />
              </button>
              <button
                className={`row-expand ${hasChildren ? "has-children" : ""}`}
                onClick={() =>
                  hasChildren &&
                  setCollapsed((v) =>
                    isCollapsed ? v.filter((x) => x !== p.id) : [...v, p.id],
                  )
                }
                aria-label={
                  isCollapsed ? "Expand subpages" : "Collapse subpages"
                }
              >
                {hasChildren ? (
                  <ChevronRight
                    size={12}
                    className={isCollapsed ? "" : "expanded"}
                  />
                ) : (
                  <span className="expand-spacer" />
                )}
              </button>
              <button className="row-main" onClick={() => setCurrent(p.id)}>
                <span className="row-icon">{p.icon || "✳"}</span>
                <span className="row-title">{p.title || "Untitled"}</span>
              </button>
              <button
                className="row-add"
                title="Add subpage"
                onClick={() => createPage(p.id)}
              >
                <Plus size={13} />
              </button>
              <button
                className={`row-favorite ${isFavorite ? "is-favorite" : ""}`}
                title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                aria-label={`${isFavorite ? "Remove" : "Add"} ${p.title || "Untitled"} ${isFavorite ? "from" : "to"} favorites`}
                aria-pressed={isFavorite}
                onClick={(event) => {
                  event.stopPropagation();
                  persist({
                    ...data,
                    favorites: isFavorite
                      ? favorites.filter((id) => id !== p.id)
                      : [...favorites, p.id],
                  });
                  setToast(isFavorite ? "Removed from favorites" : "Added to favorites");
                }}
              >
                <Star size={13} fill={isFavorite ? "currentColor" : "none"} />
              </button>
            </div>
            {!isCollapsed && tree(p.id, depth + 1)}
          </div>
        );
      });
  const restoreSelection = () => {
    const editor = editorRef.current,
      selection = window.getSelection();
    if (!editor || !selection) return;
    editor.focus();
    if (
      savedRange.current &&
      editor.contains(savedRange.current.startContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
  };
  const rememberSelection = () => {
    const selection = window.getSelection();
    if (
      selection?.rangeCount &&
      editorRef.current?.contains(selection.anchorNode)
    )
      savedRange.current = selection.getRangeAt(0).cloneRange();
  };
  const activeSyncEdit = () => {
    const selection = window.getSelection(),
      anchor =
        selection?.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? selection.anchorNode
          : selection?.anchorNode?.parentElement,
      block = anchor?.closest?.("[data-sync-id]");
    return block
      ? {
          id: block.dataset.syncId,
          html:
            block.querySelector(".synced-content")?.innerHTML ||
            block.innerHTML,
        }
      : null;
  };
  const runCommand = (cmd, value = null) => {
    restoreSelection();
    recordUndo();
    document.execCommand(cmd, false, value);
    rememberSelection();
    if (current)
      updateEditorHtml(
        current.id,
        editorRef.current.innerHTML,
        activeSyncEdit(),
      );
  };
  const findEditorBlock = (node) => {
    const editor = editorRef.current;
    let element =
      node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    while (element && element !== editor) {
      if (
        [
          "P",
          "H1",
          "H2",
          "H3",
          "H4",
          "H5",
          "H6",
          "LI",
          "BLOCKQUOTE",
          "PRE",
        ].includes(element.tagName) ||
        (element.tagName === "DIV" &&
          !element.classList.contains("callout") &&
          !element.classList.contains("equation"))
      )
        return element;
      element = element.parentElement;
    }
    return null;
  };
  const block = (kind) => {
    restoreSelection();
    const editor = editorRef.current,
      selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;
    recordUndo();
    if (kind === "ul" || kind === "ol") {
      document.execCommand(
        kind === "ul" ? "insertUnorderedList" : "insertOrderedList",
      );
      rememberSelection();
      if (current) updateEditorHtml(current.id, editor.innerHTML);
      return;
    }
    if (kind === "divider" || kind === "table") {
      document.execCommand(
        "insertHTML",
        false,
        kind === "divider"
          ? "<hr><p><br></p>"
          : "<table><tbody><tr><th>Column 1</th><th>Column 2</th></tr><tr><td>Click to edit</td><td>Click to edit</td></tr><tr><td></td><td></td></tr></tbody></table><p><br></p>",
      );
      if (current) updateEditorHtml(current.id, editor.innerHTML);
      return;
    }
    const range = selection.getRangeAt(0),
      startBlock = findEditorBlock(range.startContainer),
      endBlock = findEditorBlock(range.endContainer),
      sameBlock = startBlock && startBlock === endBlock,
      originalText = startBlock?.textContent || range.toString();
    const tags = {
      text: "p",
      h1: "h1",
      h2: "h2",
      h3: "h3",
      h4: "h4",
      quote: "blockquote",
      todo: "p",
      callout: "div",
      toggle: "details",
      equation: "div",
      code: "pre",
      synced: "div",
    };
    const wrapper = document.createElement(tags[kind] || "p");
    let content = wrapper;
    if (kind === "todo") {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      const span = document.createElement("span");
      wrapper.className = "todo-block";
      wrapper.append(checkbox, span);
      content = span;
    }
    if (kind === "callout") {
      wrapper.className = "callout";
      const icon = document.createElement("span");
      icon.textContent = "✳";
      const span = document.createElement("span");
      wrapper.append(icon, span);
      content = span;
    }
    if (kind === "toggle") {
      const summary = document.createElement("summary");
      summary.textContent = "Toggle";
      const body = document.createElement("div");
      body.className = "toggle-content";
      body.append(document.createElement("p"));
      body.firstChild.append(document.createElement("br"));
      wrapper.open = true;
      wrapper.append(summary, body);
      content = body;
    }
    if (kind === "equation") {
      wrapper.className = "equation-block";
      wrapper.setAttribute("data-placeholder", "Write an equation…");
    }
    if (kind === "synced") {
      wrapper.className = "synced-block";
      wrapper.dataset.syncId = uid();
      const label = document.createElement("small");
      label.className = "synced-label";
      label.textContent = "Synced block";
      const body = document.createElement("div");
      body.className = "synced-content";
      wrapper.append(label, body);
      content = body;
    }
    if (kind === "code") {
      const code = document.createElement("code");
      wrapper.dataset.language = codeLanguage;
      wrapper.append(code);
      content = code;
    }
    if (sameBlock) {
      if (kind === "code") {
        content.textContent = startBlock.textContent;
      } else if (kind === "toggle") {
        while (startBlock.firstChild)
          wrapper.querySelector("summary").append(startBlock.firstChild);
        if (!wrapper.querySelector("summary").textContent.trim())
          wrapper.querySelector("summary").textContent = "Toggle";
      } else
        while (startBlock.firstChild) content.append(startBlock.firstChild);
      if (kind === "equation") wrapper.textContent = originalText;
      if (kind === "todo" && !content.hasChildNodes())
        content.textContent = "To-do";
      if (kind === "toggle" && !content.hasChildNodes())
        content.append(document.createElement("br"));
      if (kind === "callout" && !content.hasChildNodes())
        content.textContent = "Write a callout…";
      startBlock.replaceWith(wrapper);
    } else {
      const fragment = range.extractContents(),
        plainText = fragment.textContent;
      if (kind === "code") content.textContent = plainText;
      else if (kind === "equation")
        wrapper.textContent = plainText;
      else if (kind === "toggle") {
        wrapper.querySelector("summary").replaceChildren(fragment);
        if (!plainText.trim())
          wrapper.querySelector("summary").textContent = "Toggle";
      } else content.append(fragment);
      range.insertNode(wrapper);
    }
    if (kind === "code") highlightCodeElement(wrapper.querySelector("code"), codeLanguage);
    const nextRange = document.createRange();
    if (kind === "toggle") {
      const body = wrapper.querySelector(".toggle-content"),
        last = body.lastElementChild || body;
      nextRange.selectNodeContents(last);
      nextRange.collapse(false);
    } else nextRange.selectNodeContents(wrapper);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    savedRange.current = selection.getRangeAt(0).cloneRange();
    setSelectionBar(null);
    setColorOpen(false);
    if (current) updateEditorHtml(current.id, editor.innerHTML);
  };
  const applyColor = (command, color) => {
    runCommand(command, color);
    setColorOpen(false);
  };
  const applyLineSpacing = (lineHeight) => {
    restoreSelection();
    const editor = editorRef.current,
      selection = window.getSelection();
    if (!editor || !selection?.rangeCount || !editor.contains(selection.anchorNode))
      return;
    recordUndo();
    const range = selection.getRangeAt(0),
      blocks = range.collapsed
        ? [findEditorBlock(range.startContainer)].filter(Boolean)
        : [...editor.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,blockquote,pre")]
            .filter((element) => range.intersectsNode(element));
    blocks.forEach((element) => {
      element.style.lineHeight = lineHeight;
    });
    rememberSelection();
    if (current) updateEditorHtml(current.id, editor.innerHTML);
  };
  const applyDefaultTextStyles = () => {
    restoreSelection();
    const editor = editorRef.current,
      selection = window.getSelection();
    if (!editor || !selection?.rangeCount || !editor.contains(selection.anchorNode))
      return;
    const range = selection.getRangeAt(0),
      blocks = range.collapsed
        ? [findEditorBlock(range.startContainer)].filter(
            (element) => element && element !== editor && element.tagName !== "PRE",
          )
        : [...editor.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,blockquote,summary,div")]
            .filter((element) => range.intersectsNode(element));
    if (!blocks.length) return;
    recordUndo();
    blocks.forEach((block) => {
      const tag = block.tagName.toLowerCase(),
        isHeading = /^h[1-6]$/.test(tag),
        sizes = { h1: "27px", h2: "21px", h3: "17px", h4: "16px", h5: "14px", h6: "14px" };
      [block, ...block.querySelectorAll("*")].forEach((element) => {
        [
          "color",
          "font-family",
          "font-size",
          "font-weight",
          "line-height",
          "letter-spacing",
          "word-spacing",
          "text-transform",
          "font-variant",
        ].forEach((property) => element.style.removeProperty(property));
        element.removeAttribute("color");
        element.removeAttribute("size");
        if (!element.getAttribute("style")?.trim()) element.removeAttribute("style");
      });
      block.style.fontFamily = isHeading ? "Manrope, sans-serif" : "DM Sans, sans-serif";
      block.style.fontSize = isHeading ? sizes[tag] || "14px" : "14px";
      block.style.color = tag === "blockquote" ? "#74796c" : isHeading ? "#282924" : "#484943";
      block.style.lineHeight = isHeading ? "1.3" : "1.8";
      if (isHeading) block.style.fontWeight = "700";
      if (tag === "p") block.style.margin = "0 0 10px";
      if (["h1", "h2", "h3"].includes(tag)) block.style.margin = "20px 0 9px";
      if (["h4", "h5", "h6"].includes(tag)) block.style.margin = "17px 0 8px";
    });
    rememberSelection();
    if (current) updateEditorHtml(current.id, editor.innerHTML);
  };
  const makePageFromSelection = (parentId) => {
    restoreSelection();
    const editor = editorRef.current,
      selection = window.getSelection();
    if (!editor || !selection?.rangeCount || !current) return;
    const range = selection.getRangeAt(0),
      source = findEditorBlock(range.startContainer),
      title =
        (source?.textContent || range.toString()).trim().slice(0, 80) ||
        "New page",
      body = source?.innerHTML || `<p>${esc(range.toString())}</p>`;
    recordUndo();
    if (source) source.remove();
    else range.deleteContents();
    const page = {
        id: uid(),
        title,
        icon: "📄",
        parentId,
        html: body,
        updatedAt: Date.now(),
        cover: "",
      },
      nextPages = [
        ...pages.map((item) =>
          item.id === current.id
            ? { ...item, html: editor.innerHTML, updatedAt: Date.now() }
            : item,
        ),
        page,
      ];
    persist({ ...data, pages: nextPages, currentId: page.id });
    setSelectionBar(null);
    setColorOpen(false);
    if (parentId)
      setCollapsed((value) => value.filter((id) => id !== parentId));
    setToast(
      parentId
        ? "Created a subpage from the selected block"
        : "Created a page from the selected block",
    );
  };
  const addImage = async (file) => {
    if (!file) return;
    try {
      let upload = file;
      if (
        ["image/jpeg", "image/png", "image/webp"].includes(file.type) &&
        window.createImageBitmap
      ) {
        const bitmap = await createImageBitmap(file),
          max = 1800,
          ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
        if (ratio < 1) {
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(bitmap.width * ratio);
          canvas.height = Math.round(bitmap.height * ratio);
          canvas
            .getContext("2d")
            .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          upload = await new Promise((resolve) =>
            canvas.toBlob(resolve, file.type, 0.86),
          );
        }
        bitmap.close();
      }
      const src = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(r.error);
        r.readAsDataURL(upload);
      });
      const editor = editorRef.current;
      if (!editor) return;
      const figure = document.createElement("figure"),
        img = document.createElement("img"),
        caption = document.createElement("figcaption"),
        after = document.createElement("p");
      img.src = src;
      img.alt = file.name;
      img.onload = () => {
        img.dataset.ready = "true";
      };
      caption.textContent = file.name;
      figure.append(img, caption);
      after.append(document.createElement("br"));
      let range = savedRange.current;
      if (!range || !editor.contains(range.startContainer)) {
        range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
      }
      recordUndo();
      range.deleteContents();
      range.insertNode(figure);
      figure.after(after);
      const selection = window.getSelection();
      range.setStart(after, 0);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      savedRange.current = range.cloneRange();
      if (current) updateEditorHtml(current.id, editor.innerHTML);
    } catch {
      setToast("This image could not be opened. Try another image file.");
    }
  };

  const exportPage = (format) => {
    if (!current) return;
    const allMarkdown = pages
      .map((p) => {
        const depth = (() => {
          let d = 0,
            x = p;
          while (x.parentId) {
            d++;
            x = pages.find((q) => q.id === x.parentId) || {};
            if (!x.id) break;
          }
          return d;
        })();
        return `${"#".repeat(Math.min(depth + 1, 6))} ${p.title || "Untitled"}\n\n${markdown(p.html)}`;
      })
      .join("\n---\n\n");
    if (format === "md")
      download("deepak-kushwaha-workspace.md", allMarkdown, "text/markdown");
    if (format === "html")
      download(
        "deepak-kushwaha-workspace.html",
        `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Deepak Kushwaha workspace</title><style>body{max-width:760px;margin:60px auto;padding:0 22px;font:16px/1.7 system-ui;color:#252620}img{max-width:100%}blockquote{border-left:3px solid #89967d;padding-left:15px;color:#666}article{margin:48px 0}hr{border:0;border-top:1px solid #ddd}</style></head><body>${pages.map((p) => `<article><h1>${esc(p.title || "Untitled")}</h1>${p.html || ""}</article>`).join("<hr>")}</body></html>`,
        "text/html",
      );
    if (format === "json")
      download(
        "deepak-kushwaha-workspace.json",
        JSON.stringify(data, null, 2),
        "application/json",
      );
    if (format === "csv") {
      const rows = [
        ["Page", "Parent", "Updated", "Content"],
        ...pages.map((p) => [
          p.title || "Untitled",
          pages.find((q) => q.id === p.parentId)?.title || "",
          new Date(p.updatedAt).toISOString(),
          markdown(p.html).replaceAll("\n", " "),
        ]),
      ];
      const csv = rows
        .map((row) =>
          row.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","),
        )
        .join("\r\n");
      download("deepak-kushwaha-pages.csv", csv, "text/csv;charset=utf-8");
    }
    setModal("");
    setToast(`${format.toUpperCase()} export ready`);
  };
  const doImport = async (fileList) => {
    let files = [...(fileList || [])];
    if (!files.length) return;
    try {
      if (files.length === 1 && /\.zip$/i.test(files[0].name))
        files = await unzipNotionExport(files[0]);
      if (files.length === 1 && /\.json$/i.test(files[0].name)) {
        const x = JSON.parse(await files[0].text());
        if (!x.pages?.length) throw Error("Invalid workspace backup");
        const n = { ...x, currentId: x.currentId || x.pages[0].id };
        if (!confirm("Replace the current workspace with this backup?")) return;
        persist(n);
        setModal("");
        setToast("Workspace restored");
        return;
      }
      const docFiles = files.filter((file) =>
        /\.(html?|md|markdown)$/i.test(file.name),
      );
      if (!docFiles.length)
        throw Error(
          "Choose HTML or Markdown pages. For image support, select the exported folder.",
        );
      let paths = files.map((file) => file.webkitRelativePath || file.name),
        rootName = paths[0].split("/")[0];
      if (
        paths.some((path) => path.includes("/")) &&
        paths.every((path) => path.startsWith(`${rootName}/`))
      )
        paths = paths.map((path) => path.slice(rootName.length + 1));
      const byPath = new Map(
        files.map((file, i) => [safePath(paths[i]), file]),
      );
      const docs = [];
      for (const file of docFiles) {
        const index = files.indexOf(file),
          path = safePath(paths[index]);
        let key = path.replace(/\.(html?|md|markdown)$/i, "");
        if (/^(index)$/i.test(key.split("/").at(-1)))
          key = key.split("/").slice(0, -1).join("/") || "index";
        let html, title;
        if (/\.m(?:d|arkdown)$/i.test(file.name)) {
          let text = await file.text();
          const dir = path.split("/").slice(0, -1).join("/");
          const imageMatches = [...text.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
          for (const match of imageMatches) {
            try {
              const assetPath = safePath(
                  decodeURIComponent(
                    new URL(
                      match[2],
                      `https://paper.local/${dir ? `${dir}/` : ""}`,
                    ).pathname.slice(1),
                  ),
                ),
                asset = byPath.get(assetPath);
              if (asset)
                text = text.replace(
                  match[0],
                  `![${match[1]}](${await fileAsDataUrl(asset)})`,
                );
            } catch {}
          }
          const titleMatch = text.match(/^#\s+(.+)$/m);
          title =
            titleMatch?.[1]?.trim() ||
            file.name.replace(/\.(md|markdown)$/i, "").replace(/[-_]/g, " ");
          if (titleMatch) text = text.replace(titleMatch[0], "");
          html = markdownToHtml(text);
        } else {
          const source = await file.text(),
            doc = new DOMParser().parseFromString(source, "text/html"),
            heading = doc.body.querySelector("h1"),
            titleFromHtml = heading?.textContent?.trim() || doc.title?.trim();
          title =
            titleFromHtml ||
            file.name.replace(/\.html?$/i, "").replace(/[-_]/g, " ");
          if (heading) heading.remove();
          const dir = path.split("/").slice(0, -1).join("/");
          for (const img of doc.body.querySelectorAll("img[src]")) {
            const src = img.getAttribute("src") || "";
            if (/^(data:|https?:|blob:|\/\/)/i.test(src)) continue;
            try {
              const assetPath = safePath(
                  decodeURIComponent(
                    new URL(
                      src,
                      `https://paper.local/${dir ? `${dir}/` : ""}`,
                    ).pathname.slice(1),
                  ),
                ),
                asset = byPath.get(assetPath);
              if (asset) img.setAttribute("src", await fileAsDataUrl(asset));
            } catch {}
          }
          html = sanitizeImportedHtml(doc.body.innerHTML);
        }
        docs.push({ key: key.replace(/\/+$/, ""), title, html, updatedAt: Date.now() });
      }
      const recordMap = new Map(docs.map((record) => [record.key.toLocaleLowerCase(), record]));
      for (const { key } of docs) {
        const parts = key.split("/");
        for (let i = 1; i < parts.length; i++) {
          const parentKey = parts.slice(0, i).join("/");
          if (!recordMap.has(parentKey.toLocaleLowerCase()))
            recordMap.set(parentKey.toLocaleLowerCase(), {
              key: parentKey,
              title: parts[i - 1].replace(/[-_]/g, " "),
              html: "<p><br></p>",
              updatedAt: Date.now(),
            });
        }
      }
      const imported = [...recordMap.values()]
        .sort((a, b) => a.key.split("/").length - b.key.split("/").length)
        .map((record) => {
          const id = uid(),
            parentKey = record.key.split("/").slice(0, -1).join("/");
          return {
            ...record,
            id,
            parentId: parentKey ? recordMap.get(parentKey.toLocaleLowerCase())?.id || null : null,
            icon: "📄",
            cover: "",
          };
        });
      const idByKey = new Map(imported.map((page) => [page.key.toLocaleLowerCase(), page.id]));
      const normalized = imported.map(({ key, ...page }) => {
        const parentKey = key.split("/").slice(0, -1).join("/");
        return {
          ...page,
          parentId: parentKey ? idByKey.get(parentKey.toLocaleLowerCase()) || null : null,
        };
      });
      const titleKey = (value) => String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
      const merged = [];
      const existingRemap = new Map();
      for (const page of pages) {
        const parentId = page.parentId ? existingRemap.get(page.parentId) || page.parentId : null;
        const duplicate = merged.find((candidate) => candidate.parentId === parentId && titleKey(candidate.title) === titleKey(page.title));
        if (duplicate) existingRemap.set(page.id, duplicate.id);
        else {
          merged.push({ ...page, parentId });
          existingRemap.set(page.id, page.id);
        }
      }
      const idRemap = new Map();
      for (const page of normalized) {
        const parentId = page.parentId ? idRemap.get(page.parentId) || existingRemap.get(page.parentId) || page.parentId : null;
        const duplicate = merged.find((candidate) => candidate.parentId === parentId && titleKey(candidate.title) === titleKey(page.title));
        if (duplicate) idRemap.set(page.id, duplicate.id);
        else {
          merged.push({ ...page, parentId });
          idRemap.set(page.id, page.id);
        }
      }
      const rootPage = normalized.find((page) => !page.parentId) || normalized[0];
      const next = {
        ...data,
        pages: merged,
        currentId: rootPage ? idRemap.get(rootPage.id) || rootPage.id : existingRemap.get(currentId) || currentId,
      };
      persist(next);
      setModal("");
      setToast(
        `Imported ${docs.length} page${docs.length === 1 ? "" : "s"} and their subpages`,
      );
    } catch (error) {
      setToast(error.message || "Could not import these files");
    }
  };
  const saveHtml = () => {
    const editor = editorRef.current;
    if (!editor || !current) return;
    const syncEdit = activeSyncEdit(),
      selection = window.getSelection(),
      anchor =
        selection?.anchorNode?.nodeType === Node.ELEMENT_NODE
          ? selection.anchorNode
          : selection?.anchorNode?.parentElement,
      activeSync = anchor?.closest?.("[data-sync-id]");
    if (syncEdit)
      editor
        .querySelectorAll(`[data-sync-id="${CSS.escape(syncEdit.id)}"]`)
        .forEach((block) => {
          if (block !== activeSync) {
            const content = block.querySelector(".synced-content") || block;
            content.innerHTML = syncEdit.html;
          }
        });
    const pageId = current.id,
      html = editor.innerHTML;
    editorDirtyPageIdRef.current = pageId;
    clearTimeout(contentSaveTimer.current);
    contentSaveTimer.current = setTimeout(
      () => updateEditorHtml(pageId, html, syncEdit),
      350,
    );
  };
  const pasteRichContent = (event) => {
    const editor = editorRef.current,
      clipboard = event.clipboardData;
    if (!editor || !clipboard) return;
    const html = clipboard.getData("text/html"),
      plainText = clipboard.getData("text/plain");
    const contentHtml = html
      ? sanitizeImportedHtml(html, false, true)
      : /```/.test(plainText)
        ? sanitizeImportedHtml(markdownToHtml(plainText), false, true)
        : "";
    if (!contentHtml) return;

    event.preventDefault();
    recordUndo();
    const holder = document.createElement("div");
    holder.innerHTML = contentHtml;
    holder.querySelectorAll("pre").forEach((pre) => {
      let code = pre.querySelector("code");
      if (!code) {
        code = document.createElement("code");
        code.textContent = pre.textContent;
        pre.replaceChildren(code);
      }
      const languageClass = [...code.classList, ...pre.classList].find((name) =>
          /^(?:language|lang)-[a-z0-9#+.-]{1,32}$/i.test(name),
        ),
        language =
          pre.dataset.language ||
          code.getAttribute("lang") ||
          languageClass?.replace(/^(?:language|lang)-/i, "") ||
          "plaintext";
      pre.dataset.language = language;
      highlightCodeElement(code, language);
    });
    const fragment = document.createDocumentFragment();
    while (holder.firstChild) fragment.append(holder.firstChild);
    if (!fragment.hasChildNodes()) {
      if (plainText) document.execCommand("insertText", false, plainText);
      saveHtml();
      return;
    }

    const selection = window.getSelection(),
      range = document.createRange();
    if (selection?.rangeCount && editor.contains(selection.anchorNode)) {
      const selectedRange = selection.getRangeAt(0);
      range.setStart(selectedRange.startContainer, selectedRange.startOffset);
      range.setEnd(selectedRange.endContainer, selectedRange.endOffset);
    } else {
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    range.deleteContents();
    const lastInserted = fragment.lastChild;
    range.insertNode(fragment);
    if (lastInserted) {
      range.setStartAfter(lastInserted);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
      savedRange.current = range.cloneRange();
    }
    saveHtml();
  };
  const results = useMemo(
    () => rankSearchEntries(
      pages.map((page) => ({
        page,
        title: page.title,
        text: page.html.replace(/<[^>]+>/g, " "),
      })),
      query,
    ).map((entry) => entry.page),
    [pages, query],
  );
  const breadcrumb = current
    ? [
        ...(function ancestors(p) {
          return p.parentId
            ? [...ancestors(pages.find((q) => q.id === p.parentId)), p]
            : [p];
        })(current),
      ]
    : [];
  const openPublish = async () => {
    if (!current) return;
    if (publishing) return;
    setPublishing(true);
    setPublishProgress(1);
    setPublishPhase("Saving changes");
    try {
      const savedCurrent = await saveChanges({ notify: false });
      if (!savedCurrent) throw new Error("Could not save changes before publishing.");
      setPublishProgress(3);
      setPublishPhase("Committing and pushing workspace");
      const response = await fetch("/api/publish", { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not start publishing.");
      if (result.unchanged) {
        setPublishProgress(100);
        setToast("GitHub Pages is already up to date");
        return;
      }
      const startedAt = Date.now();
      for (let attempt = 0; attempt < 180; attempt += 1) {
        const statusResponse = await fetch(`/api/publish/status?sha=${encodeURIComponent(result.sha)}&startedAt=${startedAt}`);
        const status = await statusResponse.json().catch(() => ({}));
        if (!statusResponse.ok) {
          setPublishPhase("Waiting for GitHub Pages confirmation");
          await new Promise((resolve) => setTimeout(resolve, 3000));
          continue;
        }
        setPublishProgress(status.progress ?? 5);
        setPublishPhase(status.phase || "Publishing to GitHub Pages");
        if (status.state === "success") {
          setToast("Published to GitHub Pages");
          return;
        }
        if (status.state === "failure") throw new Error("GitHub Pages deployment failed. Check the Actions run.");
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
      setToast("Could not confirm deployment. Check GitHub Actions.");
    } catch (error) {
      setToast(error.message || "Could not publish to GitHub Pages.");
    } finally {
      setPublishing(false);
    }
  };

  if (isPublishRoute) return <PublishedPage page={publishPage} pages={pages} workspaces={workspaces.workspaces} workspaceId={activeWorkspaceId} routePageId={publishMatch?.[1] ? decodeURIComponent(publishMatch[1]) : null} />;
  if (!workspaceReady) return <div className="app-shell" style={{ display: "grid", placeItems: "center", minHeight: "100vh", color: "var(--muted, #8d8d82)" }}>Loading your saved workspace…</div>;

  return (
    <div className="app-shell" style={{ "--sidebar-width": `${sidebarWidth}px` }}>
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="workspace-head">
          <div className="brand-mark">
            <img src={brandMark} alt="" />
          </div>
          <div className="workspace-name">
            <strong>{activeWorkspace?.name || "Workspace"}</strong>
            <small>{activeWorkspace?.description || "Workspace"}</small>
          </div>
          <button className="bare-icon" title="Switch workspace" aria-expanded={workspaceMenuOpen} onClick={() => setWorkspaceMenuOpen((open) => !open)}>
            <ChevronDown size={15} />
          </button>
          {workspaceMenuOpen && <div className="workspace-menu">
            <div className="workspace-menu-label">WORKSPACES</div>
            {orderedWorkspaces.map((workspace) => <div key={workspace.id} className={`workspace-menu-row ${workspace.id === activeWorkspaceId ? "selected" : ""}`}>
              <button className="workspace-menu-select" onClick={() => switchWorkspace(workspace)}><span className="workspace-menu-mark">{workspace.name.slice(0,1).toUpperCase()}</span><span>{workspace.name}</span>{workspace.id === activeWorkspaceId && <Check size={14} />}</button>
              <button className="workspace-menu-action" title={`Rename ${workspace.name}`} aria-label={`Rename ${workspace.name}`} onClick={() => renameWorkspace(workspace)}><Pencil size={13} /></button>
              <button className="workspace-menu-action delete" title={`Delete ${workspace.name}`} aria-label={`Delete ${workspace.name}`} onClick={() => deleteWorkspace(workspace)}><Trash2 size={13} /></button>
            </div>)}
            <div className="workspace-menu-rule" />
            <button onClick={createWorkspace}><Plus size={15} /><span>Create workspace</span></button>
          </div>}
        </div>
        <nav className="sidebar-tools">
          <button className="nav-item" onClick={() => setSearchOpen(true)}>
            <Search size={15} />
            Search<kbd>⌘ K</kbd>
          </button>
          <button className="nav-item" onClick={() => setCurrent(pages[0]?.id)}>
            <House size={15} />
            Home
          </button>
          <button
            className="nav-item"
            onClick={() => {
              const p = [...pages].sort((a, b) => b.updatedAt - a.updatedAt)[0];
              if (p) setCurrent(p.id);
            }}
          >
            <Clock3 size={15} />
            Recently edited
          </button>
          <button className="nav-item" onClick={() => setModal("settings")}>
            <Settings2 size={15} />
            Settings
          </button>
        </nav>
        <div className="sidebar-section">
          {favoritePages.length > 0 && (
            <section className="favorites-section">
              <div className="section-heading favorites-heading">
                <button className="favorites-toggle" aria-expanded={!favoritesCollapsed} onClick={() => setFavoritesCollapsed((value) => !value)}>
                  <ChevronDown size={13} className={favoritesCollapsed ? "collapsed" : ""} />
                  <span>FAVORITES</span>
                </button>
                <Star size={13} />
              </div>
              {!favoritesCollapsed && <div className="favorite-list">
                {favoritePages.map((page) => (
                  <div
                    key={page.id}
                    className={`favorite-row ${page.id === currentId ? "active" : ""} ${favoriteDragId === page.id ? "is-dragging" : ""} ${favoriteDropHint?.id === page.id ? favoriteDropHint.after ? "drop-after" : "drop-before" : ""}`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const rect = event.currentTarget.getBoundingClientRect();
                      setFavoriteDropHint({ id: page.id, after: event.clientY >= rect.top + rect.height / 2 });
                    }}
                    onDragLeave={(event) => {
                      event.stopPropagation();
                      if (!event.currentTarget.contains(event.relatedTarget)) setFavoriteDropHint(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const sourceId = event.dataTransfer.getData("application/x-paper-favorite") || favoriteDragId;
                      const afterTarget = favoriteDropHint?.id === page.id
                        ? favoriteDropHint.after
                        : event.clientY >= event.currentTarget.getBoundingClientRect().top + event.currentTarget.getBoundingClientRect().height / 2;
                      moveFavorite(sourceId, page.id, afterTarget);
                    }}
                  >
                    <button
                      className="favorite-drag-grip"
                      draggable
                      title={`Reorder ${page.title || "Untitled"}`}
                      aria-label={`Drag to reorder ${page.title || "Untitled"}`}
                      onDragStart={(event) => {
                        event.dataTransfer.setData("application/x-paper-favorite", page.id);
                        event.dataTransfer.effectAllowed = "move";
                        setFavoriteDragId(page.id);
                      }}
                      onDragEnd={() => {
                        setFavoriteDragId(null);
                        setFavoriteDropHint(null);
                      }}
                    >
                      <GripVertical size={12} />
                    </button>
                    <button className="favorite-page-link" onClick={() => setCurrent(page.id)}>
                      <span>{page.icon || "✳"}</span>
                      <span>{page.title || "Untitled"}</span>
                    </button>
                    <button
                      className="favorite-remove"
                      title={`Remove ${page.title || "Untitled"} from favorites`}
                      aria-label={`Remove ${page.title || "Untitled"} from favorites`}
                      onClick={() => {
                        persist({ ...data, favorites: favorites.filter((id) => id !== page.id) });
                        setToast("Removed from favorites");
                      }}
                    >
                      <Star size={13} fill="currentColor" />
                    </button>
                  </div>
                ))}
              </div>}
            </section>
          )}
          <div className="section-heading">
            <span>PRIVATE</span>
            <div className="section-heading-actions">
              <button
                className="tiny-icon"
                onClick={() =>
                  setCollapsed(
                    pages
                      .filter((page) => pages.some((child) => child.parentId === page.id))
                      .map((page) => page.id),
                  )
                }
                title="Collapse all folders"
                aria-label="Collapse all folders"
              >
                <ChevronsUp size={14} />
              </button>
              <button
                className="tiny-icon"
                onClick={() => createPage()}
                title="New page"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>
          <div className="page-tree">{tree()}</div>
          {dragId && (
            <div
              className={`root-drop-zone ${dropHint?.mode === "root" ? "active" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDropHint({ mode: "root" });
              }}
              onDrop={(event) => {
                event.preventDefault();
                movePage(
                  event.dataTransfer.getData("text/plain") || dragId,
                  null,
                  "root",
                );
                setDragId(null);
                setDropHint(null);
              }}
            >
              Move to top level
            </div>
          )}
          <button className="add-page-link" onClick={() => createPage()}>
            <Plus size={14} />
            New page
          </button>
        </div>
        <div className="sidebar-bottom">
          <div className="storage-card">
            <FolderOpen size={18} />
            <span className="storage-copy">
              <strong>
                {!autoSave && !saved
                  ? "Unsaved changes"
                  : repoAvailable
                    ? "Saved in this repository"
                    : "Browser save only"}
              </strong>
              <small>
                {autoSave
                  ? "content/ · auto-save"
                  : saved
                    ? "Manual save · saved"
                    : "Manual save · unsaved changes"}
              </small>
            </span>
            {repoAvailable ? (
              <Check size={14} className="storage-arrow" />
            ) : (
              <X size={14} className="storage-arrow" />
            )}
          </div>
          <div className="profile">
            <div className="avatar">D</div>
            <span>
              <strong>Deepak</strong>
              <small>Personal space</small>
            </span>
            <button className="tiny-icon" onClick={() => setModal("settings")}>
              <MoreHorizontal size={16} />
            </button>
          </div>
        </div>
        <div className="sidebar-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => { if (event.buttons) setSidebarWidth(Math.min(420, Math.max(200, event.clientX))); }} onPointerUp={() => { try { localStorage.setItem("paper-sidebar-width", String(sidebarWidth)); } catch {} }} />
      </aside>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={18} />
          </button>
          <div className="breadcrumbs">
            {breadcrumb.map((p, i) => (
              <React.Fragment key={p.id}>
                {i > 0 && <ChevronRight size={12} className="crumb-sep" />}
                <button
                  onClick={() => setCurrent(p.id)}
                  className={i === breadcrumb.length - 1 ? "current-crumb" : ""}
                >
                  {p.title || "Untitled"}
                </button>
              </React.Fragment>
            ))}
          </div>
          <div className="top-actions">
            <span className="save-status">
              <i className={saved ? "saved-dot" : "saving-dot"} />
              {saved
                ? repoAvailable
                  ? "All changes saved"
                  : "Saved in browser"
                : !repoAvailable
                  ? "Repository offline"
                  : autoSave
                    ? "Saving…"
                    : "Unsaved changes"}
            </span>
            {!autoSave && (
              <button
                className="manual-save-button"
                title="Save changes"
                aria-label="Save changes"
                onClick={() => saveChanges()}
                disabled={saved && repoAvailable}
              >
                <Check size={13} />
                {saved && repoAvailable
                  ? "Saved"
                  : repoAvailable
                    ? "Save changes"
                    : "Retry save"}
              </button>
            )}
            {current && (
              <button
                className="publish-button"
                onClick={openPublish}
                disabled={publishing}
                aria-busy={publishing}
                title={publishing ? `${publishPhase} · ${publishProgress}%` : "Publish to GitHub Pages"}
                aria-label={publishing ? `Publishing to GitHub Pages: ${publishPhase}, ${publishProgress}%` : "Publish to GitHub Pages"}
              >
                {publishing ? (
                  <span className="publish-progress-circle" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><circle className="publish-progress-track" cx="12" cy="12" r="9.5" pathLength="100" /><circle className="publish-progress-value" cx="12" cy="12" r="9.5" pathLength="100" strokeDasharray={`${publishProgress} 100`} /></svg>
                    <span>{publishProgress}%</span>
                  </span>
                ) : <Link2 size={13} />}
                {publishing ? "Deploying" : "Publish"}
              </button>
            )}
            <button
              className="share-button"
              title="Export"
              aria-label="Export"
              onClick={() => setModal("export")}
            >
              <ArrowUpFromLine size={13} />
              Export
            </button>
            <button className="bare-icon" onClick={() => setModal("pageMenu")}>
              <MoreHorizontal size={19} />
            </button>
          </div>
        </header>
        <section className="editor-wrap">
          {!current ? (
            <div className="empty-state">
              <div className="empty-illustration">
                <div className="paper-sheet">
                  <i />
                  <i />
                  <i />
                  <b>✳</b>
                </div>
                <span className="spark-a">✦</span>
                <span className="spark-b">·</span>
                <span className="plant">♧</span>
              </div>
              <p className="eyebrow">A LITTLE SPACE FOR YOUR THOUGHTS</p>
              <h1>
                Make room for
                <br />
                <em>what matters.</em>
              </h1>
              <p className="empty-desc">
                Your ideas, plans and everything in between.
                <br />
                Start with a fresh page.
              </p>
              <button className="primary-button" onClick={() => createPage()}>
                <Plus size={14} />
                Create your first page
              </button>
              <div className="quick-start">
                <span>OR TRY A TEMPLATE</span>
                <button onClick={() => createPage(null, "meeting")}>
                  ☷ Meeting notes
                </button>
                <button onClick={() => createPage(null, "journal")}>
                  ☼ Daily journal
                </button>
                <button onClick={() => createPage(null, "project")}>
                  ✳ Project brief
                </button>
              </div>
            </div>
          ) : (
            <article className="page">
              <div className={`page-cover ${current.cover || "default-cover"}`}>
                <button
                  className="cover-change"
                  onClick={() =>
                    updatePage(current.id, {
                      cover: current.cover ? "" : "sage",
                    })
                  }
                >
                  ＋ {current.cover ? "Change cover" : "Add cover"}
                </button>
              </div>
              <div className="page-inner">
                <div className="page-icon-row">
                  <button
                    className="page-icon"
                    title="Change icon"
                    onClick={() => {
                      const i = prompt(
                        "Choose an emoji for this page",
                        current.icon || "✳",
                      );
                      if (i) updatePage(current.id, { icon: i.slice(0, 4) });
                    }}
                  >
                    {current.icon || "✳"}
                  </button>
                  <button
                    className="cover-mobile"
                    onClick={() =>
                      updatePage(current.id, {
                        cover: current.cover ? "" : "sage",
                      })
                    }
                  >
                    ＋ Cover
                  </button>
                </div>
                <input
                  ref={titleRef}
                  className="title-input"
                  placeholder="Untitled"
                  value={current.title}
                  onChange={(e) =>
                    updatePage(current.id, { title: e.target.value })
                  }
                />
                <div className="page-meta">
                  <span>
                    Edited{" "}
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: "medium",
                    }).format(current.updatedAt || Date.now())}
                  </span>
                  <span>·</span>
                  <span>Private</span>
                  <button
                    className="meta-button"
                    onClick={() => setModal("pageMenu")}
                  >
                    <MoreHorizontal size={17} />
                  </button>
                </div>
                <div className="format-toolbar" aria-label="Formatting toolbar">
                  <button
                    title="Undo (⌘/Ctrl+Z)"
                    aria-label="Undo"
                    disabled={!historyRef.current.undo.length}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => performHistory(false)}
                  >
                    <Undo2 size={15} />
                  </button>
                  <button
                    title="Redo (⌘/Ctrl+Shift+Z)"
                    aria-label="Redo"
                    disabled={!historyRef.current.redo.length}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => performHistory(true)}
                  >
                    <Redo2 size={15} />
                  </button>
                  <span className="toolbar-divider" />
                  <button
                    title="Bold"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => runCommand("bold")}
                  >
                    <Bold size={15} />
                  </button>
                  <button
                    title="Italic"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => runCommand("italic")}
                  >
                    <Italic size={15} />
                  </button>
                  <button
                    title="Underline"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => runCommand("underline")}
                  >
                    <Underline size={15} />
                  </button>
                  <button
                    title="Strikethrough"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => runCommand("strikeThrough")}
                  >
                    <Strikethrough size={15} />
                  </button>
                  <span className="toolbar-divider" />
                  <button
                    title="Heading 1"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("h1")}
                  >
                    <Heading1 size={17} />
                  </button>
                  <button
                    title="Heading 2"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("h2")}
                  >
                    <Heading2 size={17} />
                  </button>
                  <button
                    title="Heading 3"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("h3")}
                  >
                    <Heading3 size={17} />
                  </button>
                  <span className="toolbar-divider" />
                  <button
                    title="Bulleted list"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("ul")}
                  >
                    <List size={16} />
                  </button>
                  <button
                    title="Numbered list"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("ol")}
                  >
                    <ListOrdered size={16} />
                  </button>
                  <button
                    title="Quote"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("quote")}
                  >
                    <Quote size={15} />
                  </button>
                  <button
                    title="To-do"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("check")}
                  >
                    <CheckSquare size={15} />
                  </button>
                  <button
                    title="Toggle"
                    aria-label="Insert toggle"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("toggle")}
                  >
                    <ChevronRight size={15} />
                  </button>
                  <button
                    title="Callout"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("callout")}
                  >
                    <Sparkles size={15} />
                  </button>
                  <span className="toolbar-divider" />
                  <button
                    title="Link"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => {
                      const url = prompt("Paste a link");
                      if (url) runCommand("createLink", url);
                    }}
                  >
                    <Link2 size={15} />
                  </button>
                  <button
                    title="Add image"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => imageRef.current?.click()}
                  >
                    <ImagePlus size={15} />
                  </button>
                  <button
                    title="Table"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("table")}
                  >
                    <FileSpreadsheet size={15} />
                  </button>
                  <button
                    title="Code block"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("code")}
                  >
                    <FileCode2 size={15} />
                  </button>
                  <select
                    className="code-language-select"
                    aria-label="Code language for the next code block"
                    title="Code language"
                    value={codeLanguage}
                    onMouseDown={rememberSelection}
                    onChange={(event) => {
                      if (event.target.value === "other") {
                        const custom = prompt("Enter a code language");
                        if (custom?.trim())
                          setCodeLanguage(
                            custom
                              .trim()
                              .toLowerCase()
                              .replace(/[^a-z0-9#+.-]+/g, "-"),
                          );
                      } else setCodeLanguage(event.target.value);
                    }}
                  >
                    <option value="plaintext">Plain text</option>
                    <option value="javascript">JavaScript</option>
                    <option value="typescript">TypeScript</option>
                    <option value="csharp">C#</option>
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                    <option value="html">HTML</option>
                    <option value="css">CSS</option>
                    <option value="json">JSON</option>
                    <option value="sql">SQL</option>
                    <option value="bash">Bash</option>
                    <option value="go">Go</option>
                    <option value="rust">Rust</option>
                    <option value="php">PHP</option>
                    <option value="ruby">Ruby</option>
                    {!CODE_LANGUAGES.includes(codeLanguage) && (
                      <option value={codeLanguage}>{codeLanguage}</option>
                    )}
                    <option value="other">Other…</option>
                  </select>
                  <select
                    className="line-spacing-select"
                    aria-label="Line spacing for selected text"
                    title="Line spacing"
                    defaultValue=""
                    onMouseDown={rememberSelection}
                    onChange={(event) => {
                      if (event.target.value)
                        applyLineSpacing(event.target.value);
                      event.target.value = "";
                    }}
                  >
                    <option value="">Spacing</option>
                    <option value="1.2">Compact</option>
                    <option value="1.5">Normal</option>
                    <option value="1.75">Relaxed</option>
                    <option value="2">Loose</option>
                  </select>
                  <button
                    className="default-settings-button"
                    title="Apply page default font, size, color, and spacing"
                    aria-label="Default settings"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      rememberSelection();
                    }}
                    onClick={applyDefaultTextStyles}
                  >
                    <Sparkles size={13} />
                    <span>Default settings</span>
                  </button>
                  <button
                    title="Divider"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      rememberSelection();
                    }}
                    onClick={() => block("divider")}
                  >
                    <Minus size={15} />
                  </button>
                </div>
                <div
                  ref={editorRef}
                  className="editor"
                  contentEditable
                  suppressContentEditableWarning
                  data-placeholder="Write something, or press ‘/’ for commands…"
                  onBeforeInput={recordUndo}
                  onInput={saveHtml}
                  onPaste={pasteRichContent}
                  onToggle={saveHtml}
                  onKeyDown={(e) => {
                    if (
                      e.key === "/" &&
                      editorRef.current.innerText.trim() === ""
                    ) {
                      e.preventDefault();
                      setModal("commands");
                    }
                  }}
                />
                <div className="editor-hint">
                  <span>
                    Type <kbd>/</kbd> for commands
                  </span>
                  <span>Changes save automatically · ⌘Z to undo</span>
                </div>
              </div>
            </article>
          )}
        </section>
      </main>
      <input
        ref={imageRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          addImage(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={importRef}
        type="file"
        accept=".json,.md,.markdown,.html,.htm,.zip,application/json,text/markdown,text/html,application/zip"
        multiple
        hidden
        onChange={(e) => {
          doImport(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={importFolderRef}
        type="file"
        webkitdirectory=""
        directory=""
        multiple
        hidden
        onChange={(e) => {
          doImport(e.target.files);
          e.target.value = "";
        }}
      />
      {toast && <div className="toast">{toast}</div>}
      {selectionBar && (
        <div
          className="selection-popover"
          style={{ left: selectionBar.left, top: selectionBar.top }}
          onMouseDown={(event) => event.preventDefault()}
        >
          <div className="selection-inline-toolbar">
            <button title="Bold" onClick={() => runCommand("bold")}>
              <Bold size={14} />
            </button>
            <button title="Italic" onClick={() => runCommand("italic")}>
              <Italic size={14} />
            </button>
            <button title="Underline" onClick={() => runCommand("underline")}>
              <Underline size={14} />
            </button>
            <button
              title="Strikethrough"
              onClick={() => runCommand("strikeThrough")}
            >
              <Strikethrough size={14} />
            </button>
            <i />
            <button
              title="Add link"
              onClick={() => {
                const url = prompt("Paste a link");
                if (url) runCommand("createLink", url);
              }}
            >
              <Link2 size={14} />
            </button>
            <button
              className="color-trigger"
              title="Text and highlight color"
              onClick={() => setColorOpen((open) => !open)}
            >
              <b>A</b>
              <ChevronDown size={11} />
            </button>
            <button
              title="Default settings"
              aria-label="Default settings"
              onMouseDown={rememberSelection}
              onClick={() => {
                applyDefaultTextStyles();
                setSelectionBar(null);
              }}
            >
              <Sparkles size={14} />
            </button>
          </div>
          {colorOpen && (
            <div className="selection-color-panel">
              <div>
                <small>TEXT</small>
                <div className="color-swatches">
                  {[
                    ["Default", "#34352f"],
                    ["Red", "#d5524c"],
                    ["Orange", "#c87939"],
                    ["Yellow", "#b18a20"],
                    ["Green", "#648351"],
                    ["Blue", "#4b77b5"],
                    ["Purple", "#8860a8"],
                  ].map(([name, color]) => (
                    <button
                      key={name}
                      title={`${name} text`}
                      style={{ "--swatch": color }}
                      onClick={() => applyColor("foreColor", color)}
                    />
                  ))}
                </div>
              </div>
              <div>
                <small>BACKGROUND</small>
                <div className="color-swatches">
                  {[
                    ["None", "transparent"],
                    ["Red", "#f9dedb"],
                    ["Orange", "#fae7d7"],
                    ["Yellow", "#f8efcf"],
                    ["Green", "#e2ecd9"],
                    ["Blue", "#dce9f7"],
                    ["Purple", "#eee4f6"],
                  ].map(([name, color]) => (
                    <button
                      key={name}
                      title={`${name} background`}
                      style={{ "--swatch": color }}
                      className={color === "transparent" ? "no-swatch" : ""}
                      onClick={() =>
                        applyColor(
                          "hiliteColor",
                          color === "transparent" ? "transparent" : color,
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className="selection-menu-title">TURN INTO</div>
          <div className="selection-options">
            <button onClick={() => block("text")}>
              <span className="selection-option-icon">T</span>
              <span>Text</span>
              <small>Paragraph</small>
            </button>
            <button onClick={() => block("h1")}>
              <span className="selection-option-icon">H1</span>
              <span>Heading 1</span>
            </button>
            <button onClick={() => block("h2")}>
              <span className="selection-option-icon">H2</span>
              <span>Heading 2</span>
            </button>
            <button onClick={() => block("h3")}>
              <span className="selection-option-icon">H3</span>
              <span>Heading 3</span>
            </button>
            <button onClick={() => block("h4")}>
              <span className="selection-option-icon">H4</span>
              <span>Heading 4</span>
            </button>
            <button onClick={() => makePageFromSelection(null)}>
              <span className="selection-option-icon">▤</span>
              <span>Page</span>
            </button>
            <button onClick={() => makePageFromSelection(current?.id)}>
              <span className="selection-option-icon">↳</span>
              <span>Page in this page</span>
            </button>
            <button onClick={() => block("ul")}>
              <span className="selection-option-icon">☷</span>
              <span>Bulleted list</span>
            </button>
            <button onClick={() => block("ol")}>
              <span className="selection-option-icon">1.</span>
              <span>Numbered list</span>
            </button>
            <button onClick={() => block("todo")}>
              <span className="selection-option-icon">☑</span>
              <span>To-do list</span>
            </button>
            <button onClick={() => block("toggle")}>
              <span className="selection-option-icon">▸</span>
              <span>Toggle list</span>
            </button>
            <button onClick={() => block("code")}>
              <span className="selection-option-icon">{"</>"}</span>
              <span>Code</span>
            </button>
            <button onClick={() => block("quote")}>
              <span className="selection-option-icon">❞</span>
              <span>Quote</span>
            </button>
            <button onClick={() => block("callout")}>
              <span className="selection-option-icon">✳</span>
              <span>Callout</span>
            </button>
            <button onClick={() => block("equation")}>
              <span className="selection-option-icon">∑</span>
              <span>Block equation</span>
            </button>
            <button onClick={() => block("synced")}>
              <span className="selection-option-icon">⟳</span>
              <span>Synced block</span>
            </button>
          </div>
        </div>
      )}
      {(modal || searchOpen) && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              if (modal !== "chooseWorkspace") setModal("");
              setSearchOpen(false);
            }
          }}
        >
          {searchOpen ? (
            <div className="search-modal">
              <div className="search-input-wrap">
                <Search size={17} />
                <input
                  autoFocus
                  placeholder="Search all your pages…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button onClick={() => setSearchOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <div className="search-results">
                {results.map((p) => (
                  <button key={p.id} onClick={() => setCurrent(p.id)}>
                    <span>{p.icon}</span>
                    <span>
                      <b>{p.title || "Untitled"}</b>
                      <small>{markdown(p.html).slice(0, 90)}</small>
                    </span>
                    <ChevronRight size={14} />
                  </button>
                ))}
                {results.length === 0 && (
                  <div className="no-results">
                    <SearchX size={20} />
                    No pages found
                  </div>
                )}
              </div>
              <div className="search-footer">
                ↑↓ to navigate <span>ESC to close</span>
              </div>
            </div>
          ) : (
            <div className="modal" role="dialog" aria-modal="true">
              {modal !== "chooseWorkspace" && <button className="modal-x" onClick={() => setModal("")}>
                <X size={17} />
              </button>}
              {modal === "chooseWorkspace" && (
                <>
                  <h2>Choose an active workspace</h2>
                  <p>Select which workspace you want to open.</p>
                  <div className="workspace-picker-list">
                    {orderedWorkspaces.map((workspace) => (
                      <button key={workspace.id} className="export-option" onClick={() => switchWorkspace(workspace)}>
                        <span className="workspace-menu-mark">{workspace.name.slice(0, 1).toUpperCase()}</span>
                        <b>{workspace.name}</b>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {modal === "export" && (
                <>
                  <h2>Export your notes</h2>
                  <p>
                    Take your writing with you. Your complete workspace is
                    included.
                  </p>
                  <div className="export-list">
                    <button
                      className="export-option"
                      onClick={() => exportPage("md")}
                    >
                      <span className="option-icon">
                        <FileText size={16} />
                      </span>
                      <span>
                        <b>Markdown</b>
                        <small>All pages in one portable .md file</small>
                      </span>
                    </button>
                    <button
                      className="export-option"
                      onClick={() => exportPage("html")}
                    >
                      <span className="option-icon">
                        <FileCode2 size={16} />
                      </span>
                      <span>
                        <b>HTML</b>
                        <small>Standalone web page with all notes</small>
                      </span>
                    </button>
                    <button
                      className="export-option"
                      onClick={() => exportPage("csv")}
                    >
                      <span className="option-icon">
                        <FileSpreadsheet size={16} />
                      </span>
                      <span>
                        <b>CSV</b>
                        <small>All pages as a spreadsheet</small>
                      </span>
                    </button>
                    <button
                      className="export-option"
                      onClick={() => exportPage("json")}
                    >
                      <span className="option-icon">
                        <Download size={16} />
                      </span>
                      <span>
                        <b>Workspace backup</b>
                        <small>All pages, hierarchy and images</small>
                      </span>
                    </button>
                  </div>
                </>
              )}
              {modal === "pageMenu" && (
                <>
                  <h2>{current?.title || "Page options"}</h2>
                  <p>Keep this page tidy and take it wherever you need.</p>
                  <div className="menu-list">
                    <button
                      onClick={() => {
                        const p = {
                          ...current,
                          id: uid(),
                          title: `${current.title || "Untitled"} copy`,
                          updatedAt: Date.now(),
                        };
                        persist({
                          ...data,
                          pages: [...pages, p],
                          currentId: p.id,
                        });
                        setModal("");
                        setToast("Page duplicated");
                      }}
                    >
                      <Copy size={15} />
                      Duplicate page
                    </button>
                    <button
                      onClick={() => {
                        if (current)
                          persist({
                            ...data,
                            favorites: favorites.includes(current.id)
                              ? favorites.filter((x) => x !== current.id)
                              : [...favorites, current.id],
                          });
                        setModal("");
                        setToast(
                          favorites.includes(current?.id)
                            ? "Removed from favorites"
                            : "Added to favorites",
                        );
                      }}
                    >
                      <Sparkles size={15} />
                      {favorites.includes(current?.id)
                        ? "Remove favorite"
                        : "Add to favorites"}
                    </button>
                    <button
                      className="danger-item"
                      onClick={() => current && deletePage(current.id)}
                    >
                      <Trash2 size={15} />
                      Delete page
                    </button>
                  </div>
                </>
              )}
              {modal === "commands" && (
                <>
                  <h2>Insert a block</h2>
                  <p>Choose something to add to your page.</p>
                  <div className="menu-list">
                    {[
                      ["Heading 1", "h1"],
                      ["Heading 2", "h2"],
                      ["Toggle", "toggle"],
                      ["Bulleted list", "ul"],
                      ["Numbered list", "ol"],
                      ["Quote", "quote"],
                      ["To-do", "check"],
                      ["Callout", "callout"],
                      ["Table", "table"],
                      ["Code block", "code"],
                      ["Divider", "divider"],
                    ].map(([label, kind]) => (
                      <button
                        key={kind}
                        onClick={() => {
                          block(kind);
                          setModal("");
                        }}
                      >
                        <Plus size={14} />
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {modal === "settings" && (
                <>
                  <h2>Workspace settings</h2>
                  <p>
                    {autoSave
                      ? "Edits are saved to this browser immediately and to the repository automatically."
                      : "Auto-save is off. Your edits stay here until you choose Save changes."}
                  </p>
                  <div className="settings-row">
                    <span>
                      <b>Auto-save</b>
                      <small>
                        {autoSave
                          ? "Save edits automatically"
                          : "Save edits only when you choose Save changes"}
                      </small>
                    </span>
                    <button
                      className={`auto-save-toggle ${autoSave ? "enabled" : ""}`}
                      role="switch"
                      aria-checked={autoSave}
                      onClick={() => setAutoSaveMode(!autoSave)}
                    >
                      <span />
                      {autoSave ? "On" : "Off"}
                    </button>
                  </div>
                  <div className="settings-row">
                    <span>
                      <b>Repository storage</b>
                      <small>content/workspace.json, pages/, and images/</small>
                    </span>
                    <span className="save-status">
                      <i
                        className={repoAvailable ? "saved-dot" : "saving-dot"}
                      />
                      {repoAvailable ? "Available" : "Offline"}
                    </span>
                  </div>
                  <div className="settings-row">
                    <span>
                      <b>Import files or ZIP</b>
                      <small>
                        Workspace JSON, Markdown, HTML, or a Notion export ZIP
                      </small>
                    </span>
                    <button
                      className="setting-button"
                      onClick={() => importRef.current?.click()}
                    >
                      Choose files
                    </button>
                  </div>
                  <div className="settings-row">
                    <span>
                      <b>Import exported folder</b>
                      <small>
                        Select an unzipped Notion export, including its image
                        files
                      </small>
                    </span>
                    <button
                      className="setting-button"
                      onClick={() => importFolderRef.current?.click()}
                    >
                      Choose folder
                    </button>
                  </div>
                  <div className="settings-row">
                    <span>
                      <b>Export workspace</b>
                      <small>Download every page as a backup</small>
                    </span>
                    <button
                      className="setting-button"
                      onClick={() => exportPage("json")}
                    >
                      Export
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PublishedPage({ page: initialPage, pages: initialPages, workspaces = [], workspaceId, routePageId }) {
  const publishedWorkspaceKey = "notion-style-editor-published-workspace";
  const [copied, setCopied] = useState(false),
    [sidebarOpen, setSidebarOpen] = useState(false),
    [publishedSidebarWidth, setPublishedSidebarWidth] = useState(() => {
      try {
        const width = Number(localStorage.getItem("paper-published-sidebar-width"));
        return width >= 180 && width <= 420 ? width : 238;
      } catch {
        return 238;
      }
    }),
    [collapsed, setCollapsed] = useState([]),
    [favoritesCollapsed, setFavoritesCollapsed] = useState(false),
    [searchQuery, setSearchQuery] = useState(""),
    [selectedWorkspaceId, setSelectedWorkspaceId] = useState(() => {
      const queryWorkspaceId = new URLSearchParams(window.location.search).get("workspaceId");
      if (queryWorkspaceId) return queryWorkspaceId;
      try {
        const remembered = JSON.parse(localStorage.getItem(publishedWorkspaceKey) || "null");
        if (workspaces.some((item) => item.id === remembered?.activeWorkspaceId)) return remembered.activeWorkspaceId;
      } catch {}
      return workspaceId;
    }),
    [selectedPageId, setSelectedPageId] = useState(routePageId || initialPage?.id),
    [workspacePickerOpen, setWorkspacePickerOpen] = useState(false);
  const orderedWorkspaces = [...workspaces].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  const selectedWorkspace = orderedWorkspaces.find((item) => item.id === selectedWorkspaceId),
    pages = selectedWorkspace?.data?.pages || initialPages,
    favoritePages = (selectedWorkspace?.data?.favorites || []).map((id) => pages.find((item) => item.id === id)).filter(Boolean),
    page = pages.find((item) => item.id === selectedPageId) || (selectedWorkspaceId === workspaceId ? initialPage : null) || pages.find((item) => item.id === selectedWorkspace?.data?.currentId) || pages[0] || null;
  const searchIndex = useMemo(() => pages.map((item) => {
    const body = new DOMParser().parseFromString(item.html || "", "text/html").body.textContent || "";
    return { item, title: item.title || "Untitled", text: body };
  }), [pages]);
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return rankSearchEntries(searchIndex, searchQuery).map((entry) => entry.item);
  }, [searchIndex, searchQuery]);
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [sidebarOpen]);
  useEffect(() => {
    try {
      localStorage.setItem("paper-published-sidebar-width", String(publishedSidebarWidth));
    } catch {}
  }, [publishedSidebarWidth]);
  const breadcrumbs = [];
  if (page) {
    let node = page,
      guard = new Set();
    while (node && !guard.has(node.id)) {
      guard.add(node.id);
      breadcrumbs.unshift(node);
      node = pages.find((item) => item.id === node.parentId);
    }
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this published link", window.location.href);
    }
  };
  const navigatePage = (id) => {
    setSelectedPageId(id);
    window.history.replaceState(null, "", `/publish/${encodeURIComponent(id)}?workspaceId=${encodeURIComponent(selectedWorkspaceId || "")}`);
  };
  const chooseWorkspace = (workspace) => {
    const nextPage = workspace.data?.pages?.find((item) => item.id === workspace.data.currentId) || workspace.data?.pages?.[0];
    setSelectedWorkspaceId(workspace.id);
    try { localStorage.setItem(publishedWorkspaceKey, JSON.stringify({ activeWorkspaceId: workspace.id })); } catch {}
    setSelectedPageId(nextPage?.id);
    setWorkspacePickerOpen(false);
    if (nextPage) window.history.replaceState(null, "", `/publish/${encodeURIComponent(nextPage.id)}?workspaceId=${encodeURIComponent(workspace.id)}`);
  };
  const pagePath = (item) => {
    const path = [], seen = new Set();
    let node = item;
    while (node && !seen.has(node.id)) {
      seen.add(node.id);
      path.unshift(node.title || "Untitled");
      node = pages.find((candidate) => candidate.id === node.parentId);
    }
    return path.join(" / ");
  };
  const tree = (parentId = null, depth = 0) =>
    pages
      .filter((item) => item.parentId === parentId)
      .map((item) => {
        const children = pages.some((child) => child.parentId === item.id),
          closed = collapsed.includes(item.id);
        return (
          <div key={item.id}>
            <div
              className={`published-nav-row ${page?.id === item.id ? "active" : ""}`}
              style={{ paddingLeft: 8 + depth * 13 }}
            >
              <button
                className="published-nav-toggle"
                aria-label={closed ? "Expand subpages" : "Collapse subpages"}
                onClick={() =>
                  children &&
                  setCollapsed((value) =>
                    closed
                      ? value.filter((id) => id !== item.id)
                      : [...value, item.id],
                  )
                }
              >
                {children ? (
                  <ChevronRight
                    size={13}
                    className={closed ? "" : "expanded"}
                  />
                ) : (
                  <span />
                )}
              </button>
              <a href={`/publish/${encodeURIComponent(item.id)}`} onClick={(event) => { event.preventDefault(); navigatePage(item.id); }}>
                <span>{item.icon || "✳"}</span>
                <span>{item.title || "Untitled"}</span>
              </a>
            </div>
            {children && !closed && tree(item.id, depth + 1)}
          </div>
        );
      });
  const children = page
    ? pages.filter((item) => item.parentId === page.id)
    : [];
  return (
    <div className="published-app">
      {sidebarOpen && (
        <button
          className="published-scrim open"
          aria-label="Close pages sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`published-sidebar ${sidebarOpen ? "open" : ""}`} style={{ "--published-sidebar-width": `${publishedSidebarWidth}px` }}>
        <a className="published-sidebar-brand" href="/publish">
          <img src={brandMark} alt="" />
          <span>Deepak Kushwaha</span>
          <small>Published pages</small>
        </a>
        <button
          className="published-sidebar-close"
          aria-label="Close pages sidebar"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={18} />
        </button>
        {favoritePages.length > 0 && (
          <>
            <div className="published-tree-heading favorites-tree-heading">
              <button type="button" className="published-favorites-toggle" aria-expanded={!favoritesCollapsed} onClick={() => setFavoritesCollapsed((value) => !value)}>
                <ChevronDown size={13} className={favoritesCollapsed ? "collapsed" : ""} />
                <span>FAVORITES</span>
              </button>
            </div>
            {!favoritesCollapsed && <nav className="published-favorites" aria-label="Favorite pages">
              {favoritePages.map((item) => (
                <button key={item.id} className={page?.id === item.id ? "active" : ""} onClick={() => { navigatePage(item.id); setSidebarOpen(false); }}>
                  <span>{item.icon || "✳"}</span>
                  <span>{item.title || "Untitled"}</span>
                </button>
              ))}
            </nav>}
          </>
        )}
        <div className="published-tree-heading">PAGES</div>
        <label className="published-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search pages"
            aria-label="Search published pages"
          />
          {searchQuery && <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear search"><X size={14} /></button>}
        </label>
        {searchQuery.trim() ? (
          <nav className="published-search-results" aria-label="Search results">
            {searchResults.length ? searchResults.map((item) => (
              <button key={item.id} className={page?.id === item.id ? "active" : ""} onClick={() => { navigatePage(item.id); setSidebarOpen(false); }}>
                <span>{item.icon || "✳"}</span>
                <span><strong>{item.title || "Untitled"}</strong><small>{pagePath(item)}</small></span>
              </button>
            )) : <p>No matching pages</p>}
          </nav>
        ) : <nav className="published-tree">{tree()}</nav>}
        <div
          className="published-sidebar-resize"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize pages sidebar"
          onPointerDown={(event) => {
            if (window.innerWidth <= 1100) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (window.innerWidth > 1100 && event.currentTarget.hasPointerCapture(event.pointerId)) {
              setPublishedSidebarWidth(Math.min(420, Math.max(180, event.clientX)));
            }
          }}
        />
      </aside>
      <main className="published-shell">
        <header className="published-topbar">
          <button
            className="published-menu"
            aria-label={sidebarOpen ? "Close pages sidebar" : "Open pages sidebar"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <Menu size={17} />
          </button>
          <a className="published-brand" href="/publish">
            <img src={brandMark} alt="" />
            <span>Deepak Kushwaha</span>
          </a>
          {workspaces.length > 1 && <div className="published-workspace-switch">
            <button className="published-workspace-button" aria-expanded={workspacePickerOpen} onClick={() => setWorkspacePickerOpen((open) => !open)}>
              {selectedWorkspace?.name || "Workspace"}<ChevronDown size={14} />
            </button>
            {workspacePickerOpen && <div className="published-workspace-menu">
              {orderedWorkspaces.map((workspace) => <button key={workspace.id} className={workspace.id === selectedWorkspaceId ? "selected" : ""} onClick={() => chooseWorkspace(workspace)}>
                <span>{workspace.name?.slice(0, 1).toUpperCase() || "W"}</span>{workspace.name || "Workspace"}{workspace.id === selectedWorkspaceId && <Check size={14} />}
              </button>)}
            </div>}
          </div>}
          <span className="read-only-badge">READ ONLY</span>
          <a
            className="published-return-editor"
            href={`/?workspaceId=${encodeURIComponent(selectedWorkspaceId || "")}&pageId=${encodeURIComponent(page?.id || "")}`}
            title="Return to editor"
          >
            <Pencil size={14} />
            <span>Back to editor</span>
          </a>
          <div className="published-actions">
            {page && (
              <button className="published-copy" onClick={copyLink}>
                <Link2 size={14} />
                {copied ? "Copied" : "Copy link"}
              </button>
            )}
          </div>
        </header>
        {page ? (
          <>
            <div className="published-container">
              <div
                className={`published-cover ${page.cover ? "has-cover" : ""}`}
              />
              <article className="published-page">
                <div className="published-breadcrumbs">
                  {breadcrumbs.map((item, index) => (
                    <React.Fragment key={item.id}>
                      {index > 0 && <span>/</span>}
                      <a href={`/publish/${encodeURIComponent(item.id)}`} onClick={(event) => { event.preventDefault(); navigatePage(item.id); }}>
                        {item.title || "Untitled"}
                      </a>
                    </React.Fragment>
                  ))}
                </div>
                <div className="published-icon">{page.icon || "✳"}</div>
                <h1>{page.title || "Untitled"}</h1>
                <div className="published-meta">
                  Published from Deepak Kushwaha <span>·</span> Read-only view
                </div>
                <div
                  className="published-content"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeImportedHtml(page.html || "", true, true),
                  }}
                />
                {children.length > 0 && (
                  <section className="published-subpages">
                    <h2>Subpages</h2>
                    {children.map((child) => (
                      <a
                        key={child.id}
                        href={`/publish/${encodeURIComponent(child.id)}`}
                        onClick={(event) => { event.preventDefault(); navigatePage(child.id); }}
                      >
                        <span>{child.icon || "✳"}</span>
                        {child.title || "Untitled"}
                        <ChevronRight size={15} />
                      </a>
                    ))}
                  </section>
                )}
              </article>
            </div>
            <footer className="published-footer">
              Made with <a href="/publish">Deepak Kushwaha</a>
            </footer>
          </>
        ) : (
          <section className="published-missing">
            <h1>Page not found</h1>
            <p>This page may have been removed from the workspace.</p>
            <a href="/">Return to Deepak Kushwaha</a>
          </section>
        )}
      </main>
    </div>
  );
}

class AppErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error("App render failed", error); }
  render() {
    if (this.state.error) return <main style={{ padding: 32, font: "14px/1.6 ui-monospace, monospace", color: "#922" }}><h1 style={{ font: "600 22px sans-serif", color: "#333" }}>App failed to load</h1><pre style={{ whiteSpace: "pre-wrap" }}>{String(this.state.error?.stack || this.state.error)}</pre></main>;
    return this.props.children;
  }
}

createRoot(document.getElementById("root")).render(
  <AppErrorBoundary>
    <React.StrictMode>
      <App />
    </React.StrictMode>
  </AppErrorBoundary>,
);
