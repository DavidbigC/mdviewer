import { promises as fs } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderInline(text) {
  let html = escapeHtml(text)
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>')
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  return html
}

export async function listMarkdownFiles(learningDir) {
  const entries = await fs.readdir(learningDir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))
}

export function resolveMarkdownPath(learningDir, fileName) {
  if (!/^[A-Za-z0-9._-]+(?: [A-Za-z0-9._-]+)*\.md$/.test(fileName)) {
    throw new Error('Invalid file name')
  }

  return path.join(learningDir, fileName)
}

export function renderMarkdown(source) {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const parts = []
  let paragraph = []
  let listItems = []
  let codeLines = []
  let codeLang = ''

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    parts.push(`<p>${renderInline(paragraph.join(' '))}</p>`)
    paragraph = []
  }

  const flushList = () => {
    if (listItems.length === 0) return
    const items = listItems.map((item) => `<li>${renderInline(item)}</li>`).join('')
    parts.push(`<ul>${items}</ul>`)
    listItems = []
  }

  const flushCode = () => {
    if (codeLines.length === 0) return
    const languageClass = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : ''
    parts.push(`<pre><code${languageClass}>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
    codeLines = []
    codeLang = ''
  }

  for (const line of lines) {
    const fenceMatch = line.match(/^```(.*)$/)
    if (fenceMatch) {
      if (codeLines.length > 0) {
        flushCode()
      } else {
        flushParagraph()
        flushList()
        codeLang = fenceMatch[1].trim()
        codeLines = []
      }
      continue
    }

    if (codeLang || codeLines.length > 0) {
      codeLines.push(line)
      continue
    }

    if (!line.trim()) {
      flushParagraph()
      flushList()
      continue
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/)
    if (headingMatch) {
      flushParagraph()
      flushList()
      const level = headingMatch[1].length
      parts.push(`<h${level}>${renderInline(headingMatch[2].trim())}</h${level}>`)
      continue
    }

    const listMatch = line.match(/^[-*]\s+(.*)$/)
    if (listMatch) {
      flushParagraph()
      listItems.push(listMatch[1].trim())
      continue
    }

    paragraph.push(line.trim())
  }

  flushParagraph()
  flushList()
  flushCode()

  return parts.join('\n')
}

function json(response, statusCode, payload) {
  response.writeHead(statusCode, { 'content-type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(payload))
}

async function serveStaticFile(publicDir, fileName, response) {
  const resolvedPath = path.join(publicDir, fileName)
  const content = await fs.readFile(resolvedPath)
  const type = fileName.endsWith('.css')
    ? 'text/css; charset=utf-8'
    : fileName.endsWith('.js')
      ? 'application/javascript; charset=utf-8'
      : 'text/html; charset=utf-8'
  response.writeHead(200, { 'content-type': type })
  response.end(content)
}

export function createRequestHandler({ learningDir, publicDir }) {
  return async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')

      if (url.pathname === '/api/files') {
        const files = await listMarkdownFiles(learningDir)
        return json(response, 200, { files })
      }

      if (url.pathname === '/api/file') {
        const name = url.searchParams.get('name') ?? ''
        const filePath = resolveMarkdownPath(learningDir, name)
        const markdown = await fs.readFile(filePath, 'utf8')
        return json(response, 200, { name, html: renderMarkdown(markdown) })
      }

      if (url.pathname === '/app.js') {
        return await serveStaticFile(publicDir, 'app.js', response)
      }

      if (url.pathname === '/styles.css') {
        return await serveStaticFile(publicDir, 'styles.css', response)
      }

      if (url.pathname === '/' || url.pathname === '/index.html') {
        return await serveStaticFile(publicDir, 'index.html', response)
      }

      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      response.end('Not found')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error'
      const statusCode = /invalid file name/i.test(message) ? 400 : 500
      json(response, statusCode, { error: message })
    }
  }
}

export function createServer({ learningDir, publicDir }) {
  return http.createServer(createRequestHandler({ learningDir, publicDir }))
}

export function startLearningViewer({
  createServer: serverFactory,
  initialPort = 3838,
  maxAttempts = 10,
  onAttempt,
}) {
  return new Promise((resolve, reject) => {
    let attempts = 0

    const tryPort = (port) => {
      attempts += 1
      onAttempt?.(port)

      const server = serverFactory()
      const handleError = (error) => {
        server.removeListener('error', handleError)
        if (error?.code === 'EADDRINUSE' && attempts < maxAttempts) {
          return tryPort(port + 1)
        }
        reject(error)
      }

      server.once('error', handleError)
      server.listen(port, () => {
        server.removeListener('error', handleError)
        resolve({ server, port })
      })
    }

    tryPort(initialPort)
  })
}

const currentFilePath = fileURLToPath(import.meta.url)
const isEntryPoint = process.argv[1] && path.resolve(process.argv[1]) === currentFilePath

if (isEntryPoint) {
  const rootDir = path.resolve(path.dirname(currentFilePath), '..')
  const learningDir = path.join(rootDir, 'learning')
  const publicDir = path.join(rootDir, 'learning-viewer/public')
  const initialPort = Number(process.env.LEARNING_VIEWER_PORT ?? 3838)

  startLearningViewer({
    createServer: () => createServer({ learningDir, publicDir }),
    initialPort,
  })
    .then(({ port }) => {
      console.log(`Learning viewer running at http://127.0.0.1:${port}`)
    })
    .catch((error) => {
      console.error(error)
      process.exitCode = 1
    })
}
