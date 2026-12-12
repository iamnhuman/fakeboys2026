import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// Classic script with the channel data built in. Even file:// needs no fetch or modules.
export default defineConfig(({command})=>({
  publicDir: false,
  base: './',
  plugins: [{
    // Local-file images can taint a canvas. Only the offline show loads these
    // data URIs, so its moving background is safe to submit to the glass GPU.
    name: 'file-show-textures',
    apply: 'build',
    generateBundle(){
      const textures=['atlas','hand'].map(name=>'data:image/webp;base64,'+
        readFileSync(new URL(`./public/media/${name}.webp`,import.meta.url)).toString('base64'))
      this.emitFile({type:'asset',fileName:'film-local.js',
        source:`document.currentScript.ontextures(...${JSON.stringify(textures)})`})
    }
  }],
  server: {
    watch: { ignored: ['**/ChatExport_*/**', '**/.work/**','**/public/media/posts/**'] },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**','**/.work/**','**/ChatExport_*/**'] },
  },
  build: {
    // During development, let the server notice rebuilds of public/app.
    outDir: command==='build' ? 'public/app' : 'dist',
    target: 'es2022',
    lib: {
      entry:'src/main.js',
      formats:['iife'],
      name:'FakeboysRecap',
      fileName:()=>'recap.js',
      cssFileName:'recap'
    }
  }
}))
