# mdviewer

A tiny markdown reader for local docs that would rather be clicked than hunted down in a folder tree.

`mdviewer` is a small Node app that scans a markdown directory, serves a sidebar of files, and renders them in a clean split-view reader in the browser.

## What It Does

- Lists markdown files and keeps them sorted
- Filters files as you type
- Renders headings, lists, inline code, emphasis, and fenced code blocks
- Opens in a simple browser UI without pulling in a frontend framework

## Quick Start

```bash
npm install
npm start
```

Then open the local URL printed by the server, usually `http://127.0.0.1:3838`.

## Tests

```bash
npm test
```

## How It Works

- `server.mjs` serves the API and static files
- `public/` contains the browser UI
- `server.test.mjs` covers the markdown listing, rendering, and server behavior

One important detail: this repo is the viewer code. By default, the app reads markdown files from a sibling `learning/` directory, so your notes live outside this repo unless you choose to add them.

## Why It Exists

Because sometimes a pile of `.md` files deserves better than twenty open tabs and a vague memory of which one had the useful bit.
