const NativeXMLHttpRequest = self.XMLHttpRequest
const bundledAssets = new Map([
  [
    '/api/texlive/pdftex/10/swiftlatexpdftex.fmt',
    {
      url: '/swiftlatex/texlive/swiftlatexpdftex.fmt',
      fileId: 'swiftlatexpdftex.fmt',
    },
  ],
  [
    '/api/texlive/pdftex/11/pdftex.map',
    {
      url: '/swiftlatex/texlive/pdftex.map',
      fileId: 'pdftex.map',
    },
  ],
])

self.XMLHttpRequest = class extends NativeXMLHttpRequest {
  open(method, url, ...args) {
    this.fileId = null
    const requestPath = new URL(String(url), self.location.origin).pathname
    const bundledAsset = bundledAssets.get(requestPath)
    if (bundledAsset) {
      this.fileId = bundledAsset.fileId
      url = bundledAsset.url
    }
    return super.open(method, url, ...args)
  }

  getResponseHeader(name) {
    if (name.toLowerCase() === 'fileid' && this.fileId) {
      return this.fileId
    }
    return super.getResponseHeader(name)
  }
}

importScripts('/swiftlatex/swiftlatexpdftex.js')
