/// <reference types="vite/client" />
/// <reference types="@ztools-center/ztools-api-types" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>
  export default component
}

// Preload services 类型声明（对应 public/preload/services.js）
interface Services {
  readFile: (file: string) => string
  writeTextFile: (text: string | { path?: string; content: string }) => string
  writeImageFile: (base64Url: string) => string | undefined
  writeMarkdownFile: (options: { content: string; path?: string }) => string
  downloadFile: (url: string, savePath?: string) => Promise<string>
  batchSaveMarkdownFiles: (files: Array<{ filename?: string; content: string }>) => { results: Array<{ success: boolean; path?: string; originalName?: string; error?: string }>, baseDir: string }
  readDirectoryFiles: (dirPath: string) => Array<{ path: string; relativePath: string; name: string; size: number; mtime: Date }>
  fileExists: (filePath: string) => boolean
  getFileInfo: (filePath: string) => { exists: boolean; size?: number; mtime?: Date; isDirectory?: boolean; isFile?: boolean; error?: string }
}

declare global {
  interface Window {
    services: Services
    ztools?: any // 临时放宽ztools类型检查
  }
}

export {}
