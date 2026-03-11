const fileListElement = document.querySelector('#file-list')
const filterInput = document.querySelector('#filter-input')
const statusElement = document.querySelector('#status')
const contentElement = document.querySelector('#content')

let files = []
let selectedFile = ''

function renderFileList() {
  const filter = filterInput.value.trim().toLowerCase()
  const filteredFiles = files.filter((file) => file.toLowerCase().includes(filter))

  fileListElement.innerHTML = ''

  if (filteredFiles.length === 0) {
    const empty = document.createElement('div')
    empty.className = 'empty-state'
    empty.textContent = 'No matching files'
    fileListElement.append(empty)
    return
  }

  for (const file of filteredFiles) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `file-button${file === selectedFile ? ' active' : ''}`
    button.textContent = file
    button.addEventListener('click', () => loadFile(file))
    fileListElement.append(button)
  }
}

async function loadFiles() {
  const response = await fetch('/api/files')
  const payload = await response.json()
  files = payload.files ?? []
  const urlName = new URLSearchParams(window.location.search).get('file')
  selectedFile = files.includes(urlName) ? urlName : (files[0] ?? '')
  renderFileList()
  if (selectedFile) {
    await loadFile(selectedFile)
  } else {
    statusElement.textContent = 'No Markdown files found.'
  }
}

async function loadFile(file) {
  selectedFile = file
  renderFileList()
  statusElement.textContent = `Loading ${file}...`

  const params = new URLSearchParams({ file })
  history.replaceState(null, '', `?${params.toString()}`)

  const response = await fetch(`/api/file?name=${encodeURIComponent(file)}`)
  const payload = await response.json()

  statusElement.textContent = payload.name
  contentElement.innerHTML = payload.html
}

filterInput.addEventListener('input', renderFileList)
loadFiles().catch((error) => {
  statusElement.textContent = 'Failed to load documents.'
  contentElement.textContent = error instanceof Error ? error.message : String(error)
})
