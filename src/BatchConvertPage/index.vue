<template>
  <div class="batch-convert-page">
    <h2>批量转换</h2>
    
    <!-- 操作区域 -->
    <div class="action-bar">
      <button class="btn-primary" @click="startBatchConvert">开始批量转换</button>
      <button class="btn-secondary" @click="clearAll">清空全部</button>
      <input 
        type="file" 
        ref="fileInput"
        @change="importHtmlFiles"
        accept=".html,text/html"
        multiple
        style="display: none"
      />
      <button 
        class="btn-secondary" 
        @click="handleImportClick"
      >导入HTML文件</button>
      <button 
        v-if="outputItems.length > 0"
        class="btn-secondary" 
        @click="exportMarkdownFiles"
      >导出Markdown文件</button>
      <button 
        v-if="outputItems.length > 1"
        class="btn-secondary" 
        @click="exportAllToSingleFile"
      >合并导出</button>
    </div>
    
    <!-- 输入区域 -->
    <div class="input-section">
      <h3>输入HTML内容</h3>
      <div class="input-area">
        <div 
          v-for="(item, index) in inputItems" 
          :key="index"
          class="input-item"
        >
          <div class="item-header">
            <span class="item-index">{{ index + 1 }}</span>
            <button class="btn-delete" @click="removeInputItem(index)">删除</button>
          </div>
          <div class="tabs">
            <div 
              class="tab" 
              :class="{ active: item.htmlTabView === 'source' }"
              @click="item.htmlTabView = 'source'"
            >源码</div>
            <div 
              class="tab" 
              :class="{ active: item.htmlTabView === 'preview' }"
              @click="item.htmlTabView = 'preview', updateHtmlPreview(item)"
            >预览</div>
          </div>
          <textarea 
            v-if="item.htmlTabView === 'source'"
            v-model="item.html"
            class="html-input"
            placeholder="请输入HTML内容..."
          ></textarea>
          <div v-else-if="item.htmlTabView === 'preview'" class="preview-container"
               :style="{ height: item.previewHeight + 'px' }"
          >
            <iframe 
              v-if="item.html"
              ref="(el) => { item.previewFrame = el as HTMLIFrameElement }"
              class="preview-frame"
              sandbox="allow-scripts"
            ></iframe>
            <div v-else class="preview-placeholder">
              HTML内容将在这里预览
            </div>
          </div>
        </div>
        <button class="btn-add" @click="addInputItem">添加更多</button>
      </div>
    </div>
    
    <!-- 输出区域 -->
    <div class="output-section" v-if="outputItems.length > 0">
      <h3>转换结果</h3>
      <div class="action-bar">
        <button class="btn-secondary" @click="copyAllResults">复制全部结果</button>
        <button class="btn-secondary" @click="exportAsTxt">导出为TXT</button>
      </div>
      <div class="output-area">
        <div 
          v-for="(item, index) in outputItems" 
          :key="index"
          class="output-item"
        >
          <div class="item-header">
            <span class="item-index">{{ index + 1 }}</span>
            <button class="btn-copy" @click="copyResult(index)">复制</button>
          </div>
          <div class="tabs">
            <div 
              class="tab" 
              :class="{ active: item.markdownTabView === 'source' }"
              @click="item.markdownTabView = 'source'"
            >纯文本</div>
            <div 
              class="tab" 
              :class="{ active: item.markdownTabView === 'preview' }"
              @click="item.markdownTabView = 'preview'"
            >语法高亮</div>
          </div>
          <textarea 
            v-if="item.markdownTabView === 'source'"
            v-model="item.markdown"
            class="markdown-output"
            readonly
          ></textarea>
          <div 
            v-else-if="item.markdownTabView === 'preview'"
            class="markdown-highlight-container"
          >
            <div 
              v-if="item.markdown"
              class="markdown-highlight"
              v-html="item.highlightedMarkdown"
            ></div>
            <div v-else class="markdown-placeholder">
              转换后的Markdown内容将在这里高亮显示
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 状态提示 -->
    <div v-if="converting" class="status-message">
      <div class="loading-spinner"></div>
      <span>正在转换中...</span>
    </div>
    
    <div v-if="errorMessage" class="error-message">
      {{ errorMessage }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue';
import { createConverterWithOptions } from '../utils/convertUtils';

interface InputItem {
  html: string;
  htmlTabView: 'source' | 'preview';
  previewFrame: HTMLIFrameElement | null;
  previewHeight: number;
}

interface OutputItem {
  markdown: string;
  highlightedMarkdown: string;
  markdownTabView: 'source' | 'preview';
}

// 响应式数据
const inputItems = ref<InputItem[]>([
  { 
    html: '', 
    htmlTabView: 'source', 
    previewFrame: null, 
    previewHeight: 300 
  }
]);
const outputItems = ref<OutputItem[]>([]);
const converting = ref(false);
const errorMessage = ref('');
const fileInput = ref<HTMLInputElement | null>(null);

// 添加输入项
const addInputItem = () => {
  inputItems.value.push({ 
    html: '', 
    htmlTabView: 'source', 
    previewFrame: null, 
    previewHeight: 300 
  });
};

// 更新Markdown语法高亮
const updateMarkdownHighlight = (markdown: string): string => {
  // 简单的语法高亮实现
  let highlighted = markdown
    // 标题
    .replace(/^(#{1})\s+(.+)$/gm, '<span class="md-heading-1"># $2</span>')
    .replace(/^(#{2})\s+(.+)$/gm, '<span class="md-heading-2">## $2</span>')
    .replace(/^(#{3})\s+(.+)$/gm, '<span class="md-heading-3">### $2</span>')
    .replace(/^(#{4})\s+(.+)$/gm, '<span class="md-heading-4">#### $2</span>')
    .replace(/^(#{5})\s+(.+)$/gm, '<span class="md-heading-5">##### $2</span>')
    .replace(/^(#{6})\s+(.+)$/gm, '<span class="md-heading-6">###### $2</span>')
    // 粗体
    .replace(/\*\*(.+?)\*\*/g, '<span class="md-bold">**$1**</span>')
    // 斜体
    .replace(/\*(.+?)\*/g, '<span class="md-italic">*$1*</span>')
    // 代码块
    .replace(/```([\s\S]*?)```/g, '<span class="md-codeblock">```$1```</span>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<span class="md-code">`$1`</span>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<span class="md-link">[$1]($2)</span>')
    // 列表项
    .replace(/^\s*[*+-]\s+(.+)$/gm, '<span class="md-list-item">* $1</span>')
    .replace(/^\s*\d+\.\s+(.+)$/gm, '<span class="md-list-item">1. $1</span>')
    // 引用
    .replace(/^>\s+(.+)$/gm, '<span class="md-quote">> $1</span>')
    // 转义换行符
    .replace(/\n/g, '<br>');
    
  return highlighted;
};

// 更新HTML预览
const updateHtmlPreview = async (item: InputItem) => {
  await nextTick();
  const frame = item.previewFrame;
  if (frame && item.html) {
    try {
      const doc = frame.contentDocument || frame.contentWindow.document;
      
      // 获取自定义CSS设置
      let customCss = '';
      const settingsStr = localStorage.getItem('settings');
      if (settingsStr) {
        try {
          const settings = JSON.parse(settingsStr);
          if (settings?.otherOptions?.useCustomCss && settings.otherOptions?.customCss) {
            customCss = settings.otherOptions.customCss;
          }
        } catch (e) {
          console.error('解析设置失败:', e);
        }
      }
      
      // 设置基础HTML结构
      const previewHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>HTML预览</title>
          <style>
            /* 基础样式 */
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 800px;
              margin: 0 auto;
              padding: 16px;
            }
            img {
              max-width: 100%;
              height: auto;
            }
            pre {
              background-color: #f5f5f5;
              padding: 12px;
              border-radius: 4px;
              overflow-x: auto;
            }
            code {
              font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
            }
            
            /* 自定义CSS */
            ${customCss}
          </style>
        </head>
        <body>
          ${item.html}
        </body>
        </html>
      `;
      
      doc.open();
      doc.write(previewHtml);
      doc.close();
      
      // 调整预览高度以适应内容
      frame.onload = () => {
        const contentHeight = doc.body.scrollHeight;
        item.previewHeight = Math.min(Math.max(contentHeight + 32, 300), 600);
      };
    } catch (error) {
      console.error('预览更新失败:', error);
    }
  }
};

// 移除输入项
const removeInputItem = (index: number) => {
  if (inputItems.value.length > 1) {
    inputItems.value.splice(index, 1);
  }
};

// 清空全部
const clearAll = () => {
  if (confirm('确定要清空所有内容吗？')) {
    inputItems.value = [{ html: '', htmlTabView: 'source', previewFrame: null, previewHeight: 300 }];
    outputItems.value = [];
    errorMessage.value = '';
  }
};

// 导入HTML文件
const importHtmlFiles = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const files = target.files;
  if (!files || files.length === 0) return;
  
  // 清空现有内容
  if (inputItems.value.length === 1 && !inputItems.value[0].html.trim()) {
    inputItems.value = [];
  }
  
  let validFileCount = 0;
  
  // 处理每个文件
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    
    // 检查文件类型
    if (!file.type.includes('html') && !file.name.endsWith('.html')) {
      errorMessage.value = `文件 ${file.name} 不是有效的HTML文件，已跳过`;
      continue;
    }
    
    validFileCount++;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (content) {
        inputItems.value.push({
          html: content,
          htmlTabView: 'source',
          previewFrame: null,
          previewHeight: 300
        });
      }
    };
    reader.onerror = () => {
      errorMessage.value = `读取文件 ${file.name} 失败`;
    };
    reader.readAsText(file);
  }
  
  if (validFileCount > 0) {
    errorMessage.value = `成功导入 ${validFileCount} 个HTML文件`;
  }
  
  // 重置input以允许重复导入同一文件
  target.value = '';
};

// 导出Markdown文件
const exportMarkdownFiles = () => {
  if (outputItems.value.length === 0) {
    errorMessage.value = '没有可导出的Markdown内容';
    return;
  }
  
  try {
    if (outputItems.value.length === 1) {
      // 单个文件导出
      const item = outputItems.value[0];
      const blob = new Blob([item.markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `converted_${new Date().toISOString().slice(0, 10)}.md`;
      document.body.appendChild(a);
      a.click();
      
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 0);
    } else {
      // 批量导出
      errorMessage.value = `正在导出 ${outputItems.value.length} 个Markdown文件，请逐个保存`;
      
      // 为每个文件创建下载链接
      outputItems.value.forEach((item, index) => {
        const blob = new Blob([item.markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `converted_${index + 1}_${new Date().toISOString().slice(0, 10)}.md`;
        document.body.appendChild(a);
        
        // 延迟点击以确保浏览器能处理多个下载
        setTimeout(() => {
          a.click();
          setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          }, 100);
        }, index * 300);
      });
    }
  } catch (error) {
    console.error('导出失败:', error);
    errorMessage.value = `导出失败: ${error instanceof Error ? error.message : '未知错误'}`;
  }
};

// 导出所有Markdown为一个文件
const exportAllToSingleFile = () => {
  if (outputItems.value.length === 0) {
    errorMessage.value = '没有可导出的Markdown内容';
    return;
  }
  
  try {
    // 合并所有Markdown内容
    const combinedMarkdown = outputItems.value
      .map((item, index) => `--- 第 ${index + 1} 个转换结果 ---
\n${item.markdown}`)
      .join('\n\n');
    
    const blob = new Blob([combinedMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `combined_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
  } catch (error) {
    console.error('导出失败:', error);
    errorMessage.value = `导出失败: ${error instanceof Error ? error.message : '未知错误'}`;
  }
};

// 获取设置并创建转换器
const createConverter = () => {
  try {
    const savedSettings = localStorage.getItem('settings');
    const settings = savedSettings ? JSON.parse(savedSettings) : {};
    return createConverterWithOptions(settings.turndownOptions || {});
  } catch (error) {
    console.error('创建转换器失败:', error);
    return createConverterWithOptions({});
  }
};

// 开始批量转换
const startBatchConvert = async () => {
  errorMessage.value = '';
  converting.value = true;
  outputItems.value = [];
  
  try {
    const converter = createConverter();
    const savedSettings = localStorage.getItem('settings');
    const settings = savedSettings ? JSON.parse(savedSettings) : {};
    const autoCopy = settings.convertOptions?.autoCopy || false;
    
    for (const item of inputItems.value) {
        if (item.html.trim()) {
          const markdown = await converter.htmlToMarkdown(item.html.trim());
          outputItems.value.push({
            markdown,
            highlightedMarkdown: updateMarkdownHighlight(markdown),
            markdownTabView: 'source'
          });
        }
      }
    
    // 如果设置了自动复制且只有一个结果，则自动复制
    if (autoCopy && outputItems.value.length === 1) {
      await copyToClipboard(outputItems.value[0].markdown);
    }
  } catch (error) {
    console.error('批量转换失败:', error);
    errorMessage.value = '转换过程中发生错误，请检查您的输入内容。';
  } finally {
    converting.value = false;
  }
};

// 复制单个结果
const copyResult = async (index: number) => {
  try {
    await copyToClipboard(outputItems.value[index].markdown);
    showNotification('复制成功');
  } catch (error) {
    console.error('复制失败:', error);
    showNotification('复制失败');
  }
};

// 复制全部结果
const copyAllResults = async () => {
  try {
    const allMarkdown = outputItems.value
      .map((item, index) => `--- 结果 ${index + 1} ---
${item.markdown}`)
      .join('\n\n');
    await copyToClipboard(allMarkdown);
    showNotification('全部复制成功');
  } catch (error) {
    console.error('复制全部失败:', error);
    showNotification('复制全部失败');
  }
};

// 导出为TXT文件
const exportAsTxt = () => {
  try {
    const allMarkdown = outputItems.value
      .map((item, index) => `--- 结果 ${index + 1} ---
${item.markdown}`)
      .join('\n\n');
    
    const blob = new Blob([allMarkdown], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markdown_batch_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('导出成功');
  } catch (error) {
    console.error('导出失败:', error);
    showNotification('导出失败');
  }
};

// 处理导入文件点击
const handleImportClick = () => {
  if (fileInput.value) {
    fileInput.value.click();
  }
};

// 复制到剪贴板
const copyToClipboard = async (text: string) => {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
  } else {
    // 降级方案
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
    } finally {
      document.body.removeChild(textArea);
    }
  }
};

// 显示通知
const showNotification = (message: string) => {
  if (window.ztools) {
    window.ztools.showNotification(message);
  } else {
    // 简单的提示
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    document.body.appendChild(notification);
    setTimeout(() => {
      document.body.removeChild(notification);
    }, 2000);
  }
};
</script>

<style scoped>
.batch-convert-page {
  padding: 16px;
  max-width: 1000px;
  margin: 0 auto;
}

.batch-convert-page h2 {
  margin-bottom: 20px;
  font-size: 24px;
  color: #333;
}

.action-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.btn-primary, .btn-secondary, .btn-add, .btn-delete, .btn-copy {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s ease;
}

.btn-primary {
  background-color: #1890ff;
  color: white;
}

.btn-primary:hover {
  background-color: #40a9ff;
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #333;
  border: 1px solid #d9d9d9;
  white-space: nowrap;
}

.btn-secondary:hover {
  background-color: #e6f7ff;
  border-color: #91d5ff;
  color: #1890ff;
}

.btn-add {
  background-color: #52c41a;
  color: white;
  width: 100%;
  margin-top: 12px;
}

.btn-add:hover {
  background-color: #73d13d;
}

.btn-delete {
  background-color: #ff4d4f;
  color: white;
  padding: 4px 8px;
  font-size: 12px;
}

.btn-delete:hover {
  background-color: #ff7875;
}

.btn-copy {
  background-color: #faad14;
  color: white;
  padding: 4px 8px;
  font-size: 12px;
}

.btn-copy:hover {
  background-color: #ffc53d;
}

.input-section, .output-section {
  margin-bottom: 30px;
}

.input-section h3, .output-section h3 {
  margin-bottom: 12px;
  font-size: 18px;
  color: #333;
}

.input-area, .output-area {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.input-item, .output-item {
  border: 1px solid #d9d9d9;
  border-radius: 6px;
  overflow: hidden;
}

.item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background-color: #fafafa;
  border-bottom: 1px solid #d9d9d9;
}

.item-index {
  font-weight: 500;
  color: #666;
}

.html-input, .markdown-output {
  width: 100%;
  min-height: 200px;
  padding: 12px;
  border: none;
  resize: vertical;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
}

.tabs {
  display: flex;
  border-bottom: 1px solid #d9d9d9;
}

.tab {
  padding: 6px 12px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  font-size: 12px;
  color: #666;
  transition: all 0.3s;
}

.tab:hover {
  color: #1890ff;
}

.tab.active {
  color: #1890ff;
  border-bottom-color: #1890ff;
  font-weight: 500;
}

.preview-container {
  border: none;
  overflow: hidden;
  position: relative;
  min-height: 200px;
}

.preview-frame {
  width: 100%;
  height: 100%;
  border: none;
  background-color: white;
}

.preview-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 200px;
  color: #999;
  background-color: #fafafa;
}

.markdown-highlight-container {
  width: 100%;
  min-height: 200px;
  max-height: 500px;
  overflow: auto;
  background-color: #fafafa;
  border: none;
}

.markdown-highlight {
  padding: 12px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.markdown-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 200px;
  color: #999;
  background-color: #fafafa;
}

/* Markdown语法高亮样式 */
.md-heading-1 {
  color: #d13030;
  font-weight: bold;
  font-size: 1.5em;
}

.md-heading-2 {
  color: #d13030;
  font-weight: bold;
  font-size: 1.3em;
}

.md-heading-3,
.md-heading-4,
.md-heading-5,
.md-heading-6 {
  color: #d13030;
  font-weight: bold;
}

.md-bold {
  font-weight: bold;
  color: #005cc5;
}

.md-italic {
  font-style: italic;
  color: #6a737d;
}

.md-code {
  background-color: #f6f8fa;
  padding: 2px 4px;
  border-radius: 3px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  color: #e36209;
}

.md-codeblock {
  display: block;
  background-color: #f6f8fa;
  padding: 12px;
  border-radius: 6px;
  margin: 8px 0;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  color: #e36209;
}

.md-link {
  color: #0366d6;
  text-decoration: underline;
}

.md-list-item {
  color: #24292e;
}

.md-quote {
  color: #6a737d;
  border-left: 4px solid #dfe2e5;
  padding-left: 8px;
}

.html-input:focus {
  outline: none;
}

.markdown-output {
  background-color: #fafafa;
  color: #333;
}

.status-message {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: #f0f9ff;
  border: 1px solid #91d5ff;
  border-radius: 4px;
  color: #1890ff;
  gap: 12px;
}

.loading-spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #f3f3f3;
  border-top: 2px solid #1890ff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.error-message {
  padding: 12px;
  background-color: #fff2f0;
  border: 1px solid #ffccc7;
  border-radius: 4px;
  color: #ff4d4f;
  margin-top: 20px;
}

.notification {
  position: fixed;
  top: 20px;
  right: 20px;
  padding: 12px 20px;
  background-color: #52c41a;
  color: white;
  border-radius: 4px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

/* 深色主题支持 */
.dark-theme .batch-convert-page h2,
.dark-theme .batch-convert-page h3 {
  color: #e0e0e0;
}

.dark-theme .item-index {
  color: #999;
}

.dark-theme .btn-secondary {
  background-color: #2d2d2d;
  color: #e0e0e0;
  border-color: #404040;
}

.dark-theme .btn-secondary:hover {
  background-color: #3d3d3d;
}

.dark-theme .input-item,
.dark-theme .output-item {
  border-color: #404040;
}

.dark-theme .item-header {
  background-color: #2d2d2d;
  border-bottom-color: #404040;
}

.dark-theme .html-input {
  background-color: #1f1f1f;
  color: #e0e0e0;
}

.dark-theme .markdown-output {
  background-color: #2d2d2d;
  color: #e0e0e0;
}

.dark-theme .tab {
  color: #999;
}

.dark-theme .tab:hover,
.dark-theme .tab.active {
  color: #1890ff;
}

.dark-theme .preview-placeholder,
.dark-theme .markdown-placeholder,
.dark-theme .markdown-highlight-container {
  background-color: #2d2d2d;
  color: #666;
}

/* 深色主题Markdown高亮 */
.dark-theme .md-heading-1,
.dark-theme .md-heading-2,
.dark-theme .md-heading-3,
.dark-theme .md-heading-4,
.dark-theme .md-heading-5,
.dark-theme .md-heading-6 {
  color: #ff6b6b;
}

.dark-theme .md-bold {
  color: #4dabf7;
}

.dark-theme .md-italic {
  color: #adb5bd;
}

.dark-theme .md-code,
.dark-theme .md-codeblock {
  background-color: #343a40;
  color: #ffd43b;
}

.dark-theme .md-link {
  color: #4dabf7;
}

.dark-theme .md-list-item {
  color: #e9ecef;
}

.dark-theme .md-quote {
  color: #adb5bd;
  border-left-color: #495057;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .batch-convert-page {
    padding: 8px;
  }
  
  .action-bar {
    flex-direction: column;
    flex-wrap: wrap;
  }
  
  .btn-primary, .btn-secondary {
    width: 100%;
    margin-bottom: 8px;
  }
  
  .html-input, .markdown-output {
    min-height: 150px;
  }
}
</style>