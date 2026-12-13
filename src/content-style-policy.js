export const preservedContentClasses = [
  "callout",
  "todo-block",
  "equation-block",
  "synced-block",
  "synced-label",
  "synced-content",
  "toggle-content",
  "gemini-timeline",
  "cl-list-item",
  "cl-list-number-circle",
  "cl-list-item-body",
  "cl-list-item-main-row",
  "cl-list-item-title-group",
  "cl-list-item-title",
  "cl-list-item-badge",
  "cl-list-item-trailing",
  "cl-list-item-value",
];

const safeStyleProperties = new Set([
  "color",
  "background-color",
  "display",
  "align-items",
  "justify-content",
  "flex",
  "flex-direction",
  "flex-wrap",
  "flex-shrink",
  "gap",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-radius",
  "font-size",
  "font-weight",
  "font-style",
  "font-family",
  "line-height",
  "font-variant",
  "letter-spacing",
  "word-spacing",
  "text-decoration",
  "text-transform",
  "vertical-align",
  "text-align",
  "white-space",
  "overflow-wrap",
  "margin-block-start",
  "margin-block-end",
  "padding-block-start",
  "padding-block-end",
  "max-width",
  "width",
  "height",
]);

export function sanitizeInlineStyle(
  value = "",
  { normalizeText = false } = {},
) {
  return String(value)
    .split(";")
    .flatMap((declaration) => {
      const colon = declaration.indexOf(":");
      if (colon < 0) return [];
      const key = declaration.slice(0, colon).trim().toLowerCase();
      const style = declaration.slice(colon + 1).trim();
      if (
        normalizeText &&
        ["color", "font-family", "font-size", "line-height"].includes(key)
      )
        return [];
      if (!safeStyleProperties.has(key) || !style || /[{};]/.test(style))
        return [];
      if (
        /url\s*\(|expression\s*\(/i.test(style) ||
        !/^[\w\s#(),.%"'\-+]+$/.test(style)
      )
        return [];
      return [`${key}:${style}`];
    })
    .join(";");
}
