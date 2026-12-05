# Paper

A small, repo-first notes editor built with React, Vite, Tailwind CSS, and Lucide icons. It runs locally in your browser and does not need an account or database.

## Run locally

1. Install Node.js (18+).
2. Run `npm install` in this folder.
3. Run `npm run dev` and open the local URL printed by Vite.

## Notes and storage

Paper auto-saves into the repository's `content/` folder while the Vite app is running. It contains `workspace.json`, one JSON file per page in `pages/`, and uploaded image assets in `images/`. Browser local storage remains as a fallback. Workspace backups also keep images embedded, so they remain portable.

Use **Publish** in the editor to open a read-only page at `/publish/<page-id>`. The viewer includes subpage links and a copy-link button; it is served by this local app and is not hosted publicly on the internet.

Use **Settings → Import** to restore a JSON backup. Exports include Markdown, standalone HTML, CSV, and a complete JSON backup. Markdown and HTML exports include the complete workspace; CSV and JSON retain all pages and their parent-page links.

Settings can also import Markdown and HTML files, an exported Notion ZIP, or an unzipped export folder. Folder and ZIP imports use their file paths to rebuild page nesting and bring in adjacent image assets. ZIP import uses the browser's native deflate support; if a browser cannot open a ZIP, unzip it first and choose the export folder.

## Included editor features

- Pages and nested subpages
- Headings, bold, italic, underline, strikethrough, lists, quotes, to-dos, callouts, links, dividers, and images
- Search, page templates, page icons, and optional cover
- Auto-save into the repository's `content/` folder
- Workspace export to Markdown, HTML, CSV, or JSON
