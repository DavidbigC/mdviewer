import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { EventEmitter, once } from 'node:events'
import { fileURLToPath } from 'node:url'

import { createRequestHandler, createServer, listMarkdownFiles, renderMarkdown, resolveMarkdownPath, startLearningViewer } from './server.mjs'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(currentDir, '..')
const learningDir = path.join(repoRoot, 'learning')
const publicDir = path.join(currentDir, 'public')

test('listMarkdownFiles returns only markdown files in sorted order', async () => {
  const files = await listMarkdownFiles(learningDir)

  assert.ok(files.length > 0)
  assert.deepEqual(files, [...files].sort((a, b) => a.localeCompare(b)))
  assert.ok(files.every((file) => file.endsWith('.md')))
  assert.ok(!files.includes('.DS_Store'))
})

test('resolveMarkdownPath rejects traversal and non-markdown names', () => {
  assert.throws(() => resolveMarkdownPath(learningDir, '../README.md'), /invalid file name/i)
  assert.throws(() => resolveMarkdownPath(learningDir, 'notes.txt'), /invalid file name/i)
})

test('renderMarkdown converts headings, lists, emphasis, inline code, and fences', () => {
  const source = [
    '# Title',
    '',
    'A paragraph with *emphasis* and `code`.',
    '',
    '- one',
    '- two',
    '',
    '```js',
    'console.log("hi")',
    '```',
  ].join('\n')

  const html = renderMarkdown(source)

  assert.match(html, /<h1>Title<\/h1>/)
  assert.match(html, /<em>emphasis<\/em>/)
  assert.match(html, /<code>code<\/code>/)
  assert.match(html, /<ul>/)
  assert.match(html, /<pre><code class="language-js">/)
  assert.match(html, /console\.log/)
})

function createMockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: '',
    writeHead(statusCode, headers) {
      this.statusCode = statusCode
      this.headers = headers
    },
    end(chunk = '') {
      this.body += chunk
    },
  }
}

test('createRequestHandler serves file list, rendered markdown, and index shell', async () => {
  const handler = createRequestHandler({
    learningDir,
    publicDir,
  })

  const filesResponse = createMockResponse()
  await handler({ url: '/api/files' }, filesResponse)
  assert.equal(filesResponse.statusCode, 200)
  const filesPayload = JSON.parse(filesResponse.body)
  assert.ok(Array.isArray(filesPayload.files))
  assert.ok(filesPayload.files.includes('options-strategies-handbook.md'))

  const fileResponse = createMockResponse()
  await handler({ url: '/api/file?name=options-strategies-handbook.md' }, fileResponse)
  assert.equal(fileResponse.statusCode, 200)
  const filePayload = JSON.parse(fileResponse.body)
  assert.equal(filePayload.name, 'options-strategies-handbook.md')
  assert.match(filePayload.html, /Options Strategies Handbook/)

  const indexResponse = createMockResponse()
  await handler({ url: '/' }, indexResponse)
  assert.equal(indexResponse.statusCode, 200)
  assert.match(indexResponse.body, /Learning Viewer/)
})

test('createServer returns a standard http server instance', () => {
  const server = createServer({
    learningDir,
    publicDir,
  })

  assert.equal(typeof server.listen, 'function')
  assert.equal(typeof server.close, 'function')
})

test('startLearningViewer retries on EADDRINUSE and resolves with the next port', async () => {
  const outcomes = ['in-use', 'ok']

  class FakeServer extends EventEmitter {
    constructor() {
      super()
    }

    listen(port, callback) {
      const outcome = outcomes.shift()
      if (outcome === 'in-use') {
        queueMicrotask(() => this.emit('error', Object.assign(new Error('in use'), { code: 'EADDRINUSE' })))
        return this
      }

      queueMicrotask(() => {
        callback?.()
        this.emit('listening')
      })
      return this
    }
  }

  const seenPorts = []
  const server = await startLearningViewer({
    createServer: () => new FakeServer(),
    initialPort: 3838,
    maxAttempts: 3,
    onAttempt: (port) => seenPorts.push(port),
  })

  assert.equal(server.port, 3839)
  assert.deepEqual(seenPorts, [3838, 3839])
})
