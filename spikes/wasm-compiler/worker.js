// Spike 1 Web Worker: validates SwiftLaTeX pdfTeX WASM compilation in-browser.
self.onmessage = async (event) => {
  const { entrypoint, files } = event.data;
  const postLog = (line) => self.postMessage({ type: 'log', line });

  try {
    importScripts('/swiftlatex/PdfTeXEngine.js');
    const engine = new PdfTeXEngine();
    await engine.loadEngine();
    postLog('Engine loaded.');

    const createdDirs = new Set();
    for (const file of files) {
      const parts = file.path.split('/');
      if (parts.length > 1) {
        let dir = '';
        for (let i = 0; i < parts.length - 1; i += 1) {
          dir = dir ? `${dir}/${parts[i]}` : parts[i];
          if (!createdDirs.has(dir)) {
            engine.makeMemFSFolder(dir);
            createdDirs.add(dir);
          }
        }
      }
      engine.writeMemFSFile(file.path, new Uint8Array(file.bytes));
    }

    engine.setEngineMainFile(entrypoint);
    const result = await engine.compileLaTeX();
    if (result.log) postLog(result.log);

    self.postMessage({
      type: 'done',
      status: result.status,
      pdf: result.pdf ? new Uint8Array(result.pdf) : null,
    });
  } catch (err) {
    postLog(err && err.message ? err.message : String(err));
    self.postMessage({ type: 'done', status: 1, pdf: null });
  }
};
