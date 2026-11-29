import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const engineWorker = readFileSync(
  new URL('../public/swiftlatex/engine-worker.js', import.meta.url),
  'utf8'
)

class MockXMLHttpRequest {
  open(_method, url) {
    this.url = String(url)
  }

  getResponseHeader() {
    return null
  }
}

function createWorkerContext() {
  const context = {
    self: {
      XMLHttpRequest: MockXMLHttpRequest,
      location: { origin: 'http://localhost:5173' },
    },
    URL,
    importScripts() {},
  }
  vm.runInNewContext(engineWorker, context)
  return context
}

test('serves the large pdftex map from the same-origin bundled asset', () => {
  const context = createWorkerContext()
  const xhr = new context.self.XMLHttpRequest()

  xhr.open('GET', '/api/texlive/pdftex/11/pdftex.map', false)

  assert.equal(xhr.url, '/swiftlatex/texlive/pdftex.map')
  assert.equal(xhr.getResponseHeader('fileid'), 'pdftex.map')
})

test('serves the engine format from the same-origin bundled asset', () => {
  const context = createWorkerContext()
  const xhr = new context.self.XMLHttpRequest()

  xhr.open(
    'GET',
    '/api/texlive/pdftex/10/swiftlatexpdftex.fmt',
    false
  )

  assert.equal(xhr.url, '/swiftlatex/texlive/swiftlatexpdftex.fmt')
  assert.equal(xhr.getResponseHeader('fileid'), 'swiftlatexpdftex.fmt')
})

test('leaves other TeX package requests on the same-origin proxy', () => {
  const context = createWorkerContext()
  const xhr = new context.self.XMLHttpRequest()

  xhr.open('GET', '/api/texlive/pdftex/26/IEEEtran.cls', false)

  assert.equal(xhr.url, '/api/texlive/pdftex/26/IEEEtran.cls')
  assert.equal(xhr.getResponseHeader('fileid'), null)
})
