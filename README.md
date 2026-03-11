# mdviewer

I love reading AI-generated slop. It deserves a cozy reader.

`mdviewer` is a tiny Node app for turning a folder of markdown into a simple, pleasant browser reading experience. Point it at your notes, half-finished AI ramblings, strategy docs, or cursed experiments and it gives them a sidebar, a filter box, and a nicer place to exist.

## Features

- Lists markdown files in a clean sidebar
- Filters files as you type
- Renders headings, lists, emphasis, inline code, and fenced code blocks
- Keeps the stack tiny: plain Node, plain browser JS, no framework drama

## Run It

```bash
npm install
npm start
```

Then open the local URL printed by the server, usually `http://127.0.0.1:3838`.

## Project Shape

- `server.mjs` runs the HTTP server and markdown API
- `public/` holds the browser UI
- `server.test.mjs` contains the test coverage

By default, the app reads markdown files from a sibling `learning/` directory. This repo is the reader, not the pile of documents.

## Closing Argument

If a machine is going to generate a mountain of words, the least we can do is give the mountain a decent reading chair.
