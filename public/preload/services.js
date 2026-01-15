const fs = require('node:fs')
const path = require('node:path')
const https = require('node:https')
const http = require('node:http')

// 通过 window 对象向渲染进程注入 nodejs 能力
window.services = {
  // 读文件
  readFile (file) {
    return fs.readFileSync(file, { encoding: 'utf-8' })
  },
  
  // 写入文本文件（支持自定义路径）
  writeTextFile (options) {
    let filePath, content;
    
    // 支持两种调用方式
    if (typeof options === 'string') {
      // 兼容旧接口
      filePath = path.join(window.ztools.getPath('downloads'), Date.now().toString() + '.txt')
      content = options
    } else {
      // 新接口，支持自定义路径
      filePath = options.path || path.join(window.ztools.getPath('downloads'), Date.now().toString() + '.txt')
      content = options.content
    }
    
    // 确保目录存在
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    
    fs.writeFileSync(filePath, content, { encoding: 'utf-8' })
    return filePath
  },
  
  // 写入Markdown文件
  writeMarkdownFile (options) {
    const filePath = options.path || path.join(window.ztools.getPath('downloads'), `markdown_${Date.now()}.md`)
    const content = options.content
    
    // 确保目录存在
    const dir = path.dirname(filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    
    fs.writeFileSync(filePath, content, { encoding: 'utf-8' })
    return filePath
  },
  
  // 图片写入到下载目录
  writeImageFile (base64Url) {
    const matchs = /^data:image\/([a-z]{1,20});base64,/i.exec(base64Url)
    if (!matchs) return
    const filePath = path.join(window.ztools.getPath('downloads'), Date.now().toString() + '.' + matchs[1])
    fs.writeFileSync(filePath, base64Url.substring(matchs[0].length), { encoding: 'base64' })
    return filePath
  },
  
  // 下载文件
  downloadFile (url, savePath) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http
      const filePath = savePath || path.join(window.ztools.getPath('downloads'), path.basename(url))
      
      // 确保目录存在
      const dir = path.dirname(filePath)
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
      
      const file = fs.createWriteStream(filePath)
      
      protocol.get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`请求失败: ${response.statusCode}`))
          file.close()
          return
        }
        
        response.pipe(file)
        
        file.on('finish', () => {
          file.close()
          resolve(filePath)
        })
      }).on('error', (error) => {
        fs.unlink(filePath, () => {})
        reject(error)
      })
    })
  },
  
  // 批量保存Markdown文件
  batchSaveMarkdownFiles (files) {
    const results = []
    const baseDir = path.join(window.ztools.getPath('downloads'), `markdown_batch_${Date.now()}`)
    
    // 确保基础目录存在
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true })
    }
    
    files.forEach((file, index) => {
      try {
        const safeFileName = file.filename || `document_${index + 1}`
        const fileName = `${safeFileName.replace(/[^a-zA-Z0-9\u4e00-\u9fa5-_]/g, '_')}.md`
        const filePath = path.join(baseDir, fileName)
        fs.writeFileSync(filePath, file.content, { encoding: 'utf-8' })
        results.push({ success: true, path: filePath, originalName: file.filename })
      } catch (error) {
        results.push({ success: false, error: error.message, originalName: file.filename })
      }
    })
    
    return { results, baseDir }
  },
  
  // 读取目录下的所有文件
  readDirectoryFiles (dirPath) {
    const results = []
    
    function readDir (dir, relativePath = '') {
      const files = fs.readdirSync(dir)
      
      files.forEach(file => {
        const filePath = path.join(dir, file)
        const stats = fs.statSync(filePath)
        
        if (stats.isDirectory()) {
          readDir(filePath, path.join(relativePath, file))
        } else {
          results.push({
            path: filePath,
            relativePath: path.join(relativePath, file),
            name: file,
            size: stats.size,
            mtime: stats.mtime
          })
        }
      })
    }
    
    readDir(dirPath)
    return results
  },
  
  // 检查文件是否存在
  fileExists (filePath) {
    return fs.existsSync(filePath)
  },
  
  // 获取文件信息
  getFileInfo (filePath) {
    try {
      const stats = fs.statSync(filePath)
      return {
        exists: true,
        size: stats.size,
        mtime: stats.mtime,
        isDirectory: stats.isDirectory(),
        isFile: stats.isFile()
      }
    } catch (error) {
      return { exists: false, error: error.message }
    }
  }
}
