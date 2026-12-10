# Paper

A small, repo-first notes editor built with React, Vite, Tailwind CSS, and Lucide icons. It runs locally in your browser and does not need an account or database.

## Run locally

1. Install Node.js (18+).
2. Run `npm install` in this folder.
3. Run `npm run dev` and open the local URL printed by Vite.

## Notes and storage

Paper auto-saves into the repository's `content/` folder while the Vite app is running. It contains `workspace.json`, one JSON file per page in `pages/`, and uploaded image assets in `images/`. Browser local storage remains as a fallback. Workspace backups also keep images embedded, so they remain portable.

Use **Publish** in the editor to open a read-only page at `/publish/<page-id>`. GitHub Pages deploys a separate static, read-only version of the pages from `content/workspace.json`; the editor and its editing controls are not part of the published site. The published home page is the workspace's current page, and the sidebar links to the workspace pages and subpages.

## Go live on GitHub Pages

1. In the GitHub repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
2. Push the repository changes and `content/` notes to the `dev` branch. The **Publish read-only notes** workflow builds and deploys the static site when `content/` changes.
3. Open **Actions → Publish read-only notes** to see the deployment. The repository site URL is `https://deepakkushwaha01.github.io/paper/`.

The published site is a snapshot: after editing notes locally, commit and push the changed `content/` files to `dev` to update the live site. The publish workflow uses the same compiled stylesheet as the app's read-only view, and rebuilds when that stylesheet changes. Safe layout formatting in pasted or imported content is retained when publishing. Anyone with the site URL can read the pages included in the published workspace.

Use **Settings → Import** to restore a JSON backup. Exports include Markdown, standalone HTML, CSV, and a complete JSON backup. Markdown and HTML exports include the complete workspace; CSV and JSON retain all pages and their parent-page links.

Settings can also import Markdown and HTML files, an exported Notion ZIP, or an unzipped export folder. Folder and ZIP imports use their file paths to rebuild page nesting and bring in adjacent image assets. ZIP import uses the browser's native deflate support; if a browser cannot open a ZIP, unzip it first and choose the export folder.

## Included editor features

- Pages and nested subpages
- Headings, bold, italic, underline, strikethrough, lists, quotes, to-dos, callouts, links, dividers, and images
- Search, page templates, page icons, and optional cover
- Auto-save into the repository's `content/` folder
- Workspace export to Markdown, HTML, CSV, or JSON
