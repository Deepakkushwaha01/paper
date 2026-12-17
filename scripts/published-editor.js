(() => {
  const pageId = document.body.dataset.pageId;
  const workspaceId = document.body.dataset.workspaceId;
  const title = document.querySelector(".published-page h1");
  const content = document.querySelector(".published-content");
  const mode = document.querySelector("[data-published-mode]");
  const start = document.querySelector("[data-edit-start]");
  const save = document.querySelector("[data-edit-save]");
  const cancel = document.querySelector("[data-edit-cancel]");
  const status = document.querySelector("[data-edit-status]");
  if (!pageId || !workspaceId || !title || !content || !start || !save || !cancel) return;

  const storageKey = `paper-github-draft-v1:${workspaceId}:${pageId}`;
  const published = { title: title.textContent, html: content.innerHTML };
  const safeTags = new Set([
    "A", "B", "BLOCKQUOTE", "BR", "CODE", "DEL", "DIV", "EM", "FIGCAPTION",
    "FIGURE", "H1", "H2", "H3", "H4", "H5", "H6", "HR", "I", "IMG", "INPUT",
    "LI", "MARK", "OL", "P", "PRE", "S", "SPAN", "STRONG", "TABLE", "TBODY",
    "TD", "TH", "THEAD", "TR", "U", "UL",
  ]);

  const cleanHtml = (html) => {
    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    doc.querySelectorAll("script,style,iframe,object,embed,form,svg,video,audio").forEach((node) => node.remove());
    [...doc.body.querySelectorAll("*")].forEach((node) => {
      if (!safeTags.has(node.tagName)) {
        node.replaceWith(...node.childNodes);
        return;
      }
      [...node.attributes].forEach((attribute) => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value;
        if (name.startsWith("on") || name === "contenteditable" || name === "spellcheck") {
          node.removeAttribute(attribute.name);
        } else if (name === "href" && !/^(https?:|mailto:|#|\.\/|\.\.\/)/i.test(value)) {
          node.removeAttribute(attribute.name);
        } else if (name === "src" && !/^(https?:|\/|\.\.\/images\/|\.\/images\/|data:image\/(?:png|jpe?g|gif|webp);base64,)/i.test(value)) {
          node.removeAttribute(attribute.name);
        } else if (name === "style" && /url\s*\(|expression\s*\(|@import|behavior\s*:/i.test(value)) {
          node.removeAttribute(attribute.name);
        } else if (!["href", "src", "alt", "title", "width", "height", "colspan", "rowspan", "class", "style", "data-language", "open", "type", "disabled"].includes(name)) {
          node.removeAttribute(attribute.name);
        }
      });
    });
    return doc.body.innerHTML;
  };

  let savedDraft = published;
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (draft && typeof draft.title === "string" && typeof draft.html === "string") {
      savedDraft = { title: draft.title, html: cleanHtml(draft.html) };
      title.textContent = savedDraft.title;
      content.innerHTML = savedDraft.html;
    }
  } catch {}

  const setEditing = (editing) => {
    title.contentEditable = String(editing);
    content.contentEditable = String(editing);
    document.body.classList.toggle("published-editing", editing);
    mode.textContent = editing ? "EDIT MODE" : "READ ONLY";
    start.hidden = editing;
    save.hidden = !editing;
    cancel.hidden = !editing;
    if (editing) {
      status.textContent = "Edits save to this browser only.";
      title.focus();
    }
  };

  start.addEventListener("click", () => setEditing(true));
  save.addEventListener("click", () => {
    const next = {
      title: title.textContent.trim() || "Untitled",
      html: cleanHtml(content.innerHTML),
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      title.textContent = next.title;
      content.innerHTML = next.html;
      savedDraft = next;
      setEditing(false);
      status.textContent = "Saved in this browser.";
    } catch {
      status.textContent = "Could not save this draft in browser storage.";
    }
  });
  cancel.addEventListener("click", () => {
    title.textContent = savedDraft.title;
    content.innerHTML = savedDraft.html;
    setEditing(false);
    status.textContent = "Unsaved edits discarded.";
  });
})();
