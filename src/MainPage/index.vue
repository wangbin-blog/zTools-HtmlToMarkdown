<script lang="ts" setup>
import { ref, watch, onMounted, nextTick } from 'vue';
import { converter, createConverterWithOptions } from '../utils/convertUtils';

// 定义props
const props = defineProps<{
  enterAction?: { code?: string; payload?: any; type?: string }
}>();

// 响应式数据
const urlInput = ref('');
const activeTab = ref('Markdown'); // HTML, 选择器, Markdown, 图片
const markdownContent = ref('');
const htmlContent = ref('');
const loading = ref(false);
const error = ref('');
const recentResults = ref([]);
const currentConverter = ref(converter);
const htmlTabView = ref('source'); // source 或 preview
const previewFrame = ref<HTMLIFrameElement | null>(null);
const previewHeight = ref(400); // 默认预览高度
const markdownTabView = ref('source'); // source 或 preview
const highlightedMarkdown = ref('');
const fileInput = ref<HTMLInputElement | null>(null);

// 加载设置中的配置选项
const loadSettings = () => {
  try {
    const savedSettings = localStorage.getItem('settings');
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      // 如果有TurnDown设置，则创建新的转换器实例
      if (settings.turndownOptions) {
        // 合并基础选项和TurnDown选项
        const options = {
          // 基础选项
          gfm: true,
          tables: true,
          breaks: true,
          // 转换选项
          removeComments: settings.convertOptions?.removeComments !== false,
          preserveHtml: settings.convertOptions?.preserveHtml || false,
          // TurnDown选项
          ...settings.turndownOptions
        };
        currentConverter.value = createConverterWithOptions(options);
      }
      return settings;
    }
  } catch (error) {
    console.error('加载设置失败:', error);
  }
  return null;
};

// 处理URL输入和转换
const handleConvertUrl = async () => {
  if (!urlInput.value.trim()) {
    error.value = '请输入有效的网址';
    return;
  }
  
  try {
    loading.value = true;
    error.value = '';
    console.log('当前转换器:', currentConverter.value);
    // 使用当前配置的转换器
    const result = await currentConverter.value.convertUrlToMarkdown(urlInput.value);
    console.log('转换结果:', result);
    htmlContent.value = `<!-- 从 ${result.url} 获取的内容 -->\n<!-- 标题: ${result.title} -->`;
    markdownContent.value = result.markdown;
    
    // 保存到最近结果
    saveToRecent(htmlContent.value, markdownContent.value, result.title, result.url);
    
    // 设置为Markdown标签页
    activeTab.value = 'Markdown';
  } catch (err) {
    error.value = '转换失败，请检查URL是否有效';
    console.error('转换错误:', err);
  } finally {
    loading.value = false;
  }
};

// 处理从剪贴板粘贴
const handlePaste = async () => {
  try {
    if (navigator.clipboard) {
      const text = await navigator.clipboard.readText();
      
      // 检查是否为URL
      if (text.trim().startsWith('http://') || text.trim().startsWith('https://')) {
        urlInput.value = text.trim();
        handleConvertUrl();
      } 
      // 检查是否为HTML
      else if (text.includes('<html') || text.includes('<body') || text.includes('<div')) {
        htmlContent.value = text;
        activeTab.value = 'HTML';
      }
    }
  } catch (err) {
    console.error('粘贴失败:', err);
  }
};

// 处理保存为文件
const handleSave = () => {
  if (markdownContent.value.trim()) {
    try {
      // 优先使用utools的API保存文件
      if (window.ztools) {
        const fileName = `markdown_${new Date().getTime()}.md`;
        window.ztools.showSaveDialog({
          title: '保存Markdown文件',
          defaultPath: fileName,
          filters: [
            { name: 'Markdown文件', extensions: ['md'] }
          ]
        }).then(path => {
          if (path) {
            if (window.services?.writeTextFile) {
              window.services.writeTextFile({
                path,
                content: markdownContent.value
              });
              
              // 显示文件在资源管理器中
              window.ztools.shellShowItemInFolder(path);
              window.ztools.showNotification('文件保存成功');
            }
          }
        });
      } else {
        // 降级方案
        const blob = new Blob([markdownContent.value], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `markdown_${new Date().getTime()}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('保存失败:', err);
      if (window.ztools) {
        window.ztools.showNotification('文件保存失败');
      }
    }
  }
};

// 复制到剪贴板的工具函数
const copyToClipboard = async (content) => {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(content);
    } else {
      // 降级方案
      const textArea = document.createElement('textarea');
      textArea.value = content;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    
    if (window.ztools) {
      window.ztools.showNotification('已复制到剪贴板');
    }
  } catch (error) {
    console.error('复制失败:', error);
    if (window.ztools) {
      window.ztools.showNotification('复制失败，请手动复制');
    }
    throw error;
  }
};

// 处理复制到剪贴板
const handleCopy = async () => {
  if (markdownContent.value.trim()) {
    try {
      await copyToClipboard(markdownContent.value);
    } catch (err) {
      console.error('复制失败:', err);
    }
  }
};

// 保存到最近结果
const saveToRecent = (html, markdown, title = '', url = '') => {
  const result = {
    id: Date.now(),
    title: title || `转换结果 ${new Date().toLocaleString()}`,
    url: url,
    html: html.substring(0, 50) + (html.length > 50 ? '...' : ''),
    markdown: markdown
  };
  
  recentResults.value.unshift(result);
  if (recentResults.value.length > 10) {
    recentResults.value = recentResults.value.slice(0, 10);
  }
  
  // 保存到本地存储
  localStorage.setItem('recentResults', JSON.stringify(recentResults.value));
};

// 处理HTML到Markdown的转换
const handleHtmlToMarkdown = async () => {
  if (!htmlContent.value.trim()) {
    markdownContent.value = '';
    highlightedMarkdown.value = '';
    return;
  }
  
  try {
    loading.value = true;
    
    // 使用当前配置的转换器
    const markdown = currentConverter.value.htmlToMarkdown(htmlContent.value,{});
    markdownContent.value = markdown;
    
    // 更新语法高亮
    updateMarkdownHighlight(markdown);
    
    // 保存到最近结果
    saveToRecent(htmlContent.value, markdownContent.value);
    
    activeTab.value = 'Markdown';
  } catch (error) {
    console.error('HTML转换失败:', error);
    error.value = `转换失败: ${error.message}`;
    highlightedMarkdown.value = `转换失败: ${error.message}`;
  } finally {
    loading.value = false;
  }
};

// 导入HTML文件
const importHtmlFile = (event) => {
  const target = event.target;
  const file = target.files?.[0];
  if (!file) return;
  
  // 检查文件类型
  if (!file.type.includes('html') && !file.name.endsWith('.html')) {
    error.value = '请导入HTML文件';
    return;
  }
  
  const reader = new FileReader();
  reader.onload = (e) => {
    const content = e.target?.result;
    if (typeof content === 'string') {
      htmlContent.value = content;
      // 自动转换
      handleHtmlToMarkdown();
    }
  };
  reader.onerror = () => {
    error.value = '文件读取失败';
  };
  reader.readAsText(file);
  
  // 重置input以允许重复导入同一文件
  target.value = '';
};

// 导出Markdown文件
const exportMarkdownFile = () => {
  if (!markdownContent.value.trim()) {
    error.value = '没有可导出的Markdown内容';
    return;
  }
  
  try {
    // 创建Blob
    const blob = new Blob([markdownContent.value], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    // 创建下载链接
    const a = document.createElement('a');
    a.href = url;
    a.download = `converted_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    
    // 触发下载
    a.click();
    
    // 清理
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 0);
  } catch (err) {
    console.error('导出失败:', err);
    error.value = `导出失败: ${err instanceof Error ? err.message : '未知错误'}`;
  }
};

// 更新Markdown语法高亮
const updateMarkdownHighlight = (markdown) => {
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
  
  highlightedMarkdown.value = highlighted;
};

// 监听enterAction变化，处理URL或文件输入
watch(() => props.enterAction, (action) => {
  if (!action) return;
  
  // 处理URL匹配
  if (action.code === 'urlConvert' && action.payload) {
    urlInput.value = action.payload;
    handleConvertUrl();
  }
  
  // 处理文件输入
  if (action.code === 'fileConvert' && action.type === 'files' && action.payload) {
    try {
      // 使用转换工具类读取并转换文件
      if (window.services?.readFile) {
        const fileContent = window.services.readFile(action.payload[0]?.path || '');
        htmlContent.value = fileContent;
        
        // 自动转换HTML到Markdown
        handleHtmlToMarkdown();
        
        // 检查是否启用了自动复制
        const settings = loadSettings();
        if (settings?.convertOptions?.autoCopy) {
          setTimeout(() => handleCopy(), 500);
        }
      }
    } catch (err) {
      console.error('读取文件失败:', err);
      error.value = '读取文件失败';
    }
  }
}, { immediate: true });

// 加载最近结果
const loadRecentResults = () => {
  try {
    const saved = localStorage.getItem('recentResults');
    if (saved) {
      recentResults.value = JSON.parse(saved);
    }
  } catch (error) {
    console.error('加载最近结果失败:', error);
  }
};

// 处理导入文件点击
const handleImportClick = () => {
  if (fileInput.value) {
    fileInput.value.click();
  }
};

// 更新HTML预览
  const updateHtmlPreview = async () => {
    await nextTick();
    if (previewFrame.value && htmlContent.value) {
      try {
        const frame = previewFrame.value;
        const doc = frame.contentDocument || frame.contentWindow.document;
        
        // 获取自定义CSS设置
        let customCss = '';
        const settings = loadSettings();
        if (settings?.otherOptions?.useCustomCss && settings.otherOptions?.customCss) {
          customCss = settings.otherOptions.customCss;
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
            ${htmlContent.value}
          </body>
          </html>
        `;
        
        doc.open();
        doc.write(previewHtml);
        doc.close();
        
        // 调整预览高度以适应内容
        frame.onload = () => {
          const contentHeight = doc.body.scrollHeight;
          previewHeight.value = Math.min(Math.max(contentHeight + 32, 400), 800);
        };
      } catch (error) {
        console.error('预览更新失败:', error);
      }
    }
  };

// 监听htmlContent变化更新预览
watch(htmlContent, () => {
  if (htmlTabView.value === 'preview') {
    updateHtmlPreview();
  }
});

// 监听markdownContent变化更新高亮
watch(markdownContent, (newContent) => {
  if (markdownTabView.value === 'preview' && newContent) {
    updateMarkdownHighlight(newContent);
  }
});

// 监听markdownTabView变化
watch(markdownTabView, (newTab) => {
  if (newTab === 'preview' && markdownContent.value) {
    updateMarkdownHighlight(markdownContent.value);
  }
});

// 初始化时加载设置和最近结果
onMounted(() => {
  loadSettings();
  loadRecentResults();
  
  // 监听设置变化（在其他页面修改设置时）
  window.addEventListener('storage', (e) => {
    if (e.key === 'settings') {
      loadSettings();
      
      // 如果正在预览HTML，重新更新预览以应用自定义CSS
      if (htmlTabView.value === 'preview' && htmlContent.value) {
        updateHtmlPreview();
      }
    }
  });
});
</script>

<template>
  <div class="main-page">
    <!-- URL输入区域 -->
    <div class="url-input-container">
      <input
        v-model="urlInput"
        type="text"
        placeholder="请输入网址"
        class="url-input"
        @keyup.enter="handleConvertUrl"
      />
      <button 
        class="convert-btn" 
        @click="handleConvertUrl"
        :disabled="loading"
      >
        <span v-if="loading">转换中...</span>
        <span v-else>▶</span>
      </button>
      <button class="file-btn" @click="() => console.log('选择文件')">
        📁
      </button>
    </div>
    
    <!-- 错误提示 -->
    <div v-if="error" class="error-message">
      {{ error }}
    </div>
    
    <!-- 标签页切换 -->
    <div class="tabs">
      <div 
        v-for="tab in ['HTML', '选择器', 'Markdown', '图片']" 
        :key="tab"
        class="tab"
        :class="{ active: activeTab === tab }"
        @click="activeTab = tab"
      >
        {{ tab }}
      </div>
      
      <!-- 右侧操作按钮 -->
      <div class="tab-actions">
        <button class="action-btn" @click="handlePaste">
          📋
        </button>
        <button class="action-btn" @click="handleCopy">
          📄
        </button>
        <button class="action-btn" @click="handleSave">
          💾
        </button>
        <input 
          type="file" 
          ref="fileInput"
          @change="importHtmlFile"
          accept=".html,text/html"
          style="display: none"
        />
        <button class="action-btn" @click="handleImportClick">📥</button>
        <button class="action-btn" @click="exportMarkdownFile" :disabled="!markdownContent">📤</button>
      </div>
    </div>
    
    <!-- 内容显示区域 -->
    <div class="content-container">
      <div v-if="activeTab === 'Markdown'">
          <div class="markdown-tabs">
            <div 
              class="markdown-tab" 
              :class="{ active: markdownTabView === 'source' }"
              @click="markdownTabView = 'source'"
            >纯文本</div>
            <div 
              class="markdown-tab" 
              :class="{ active: markdownTabView === 'preview' }"
              @click="markdownTabView = 'preview', updateMarkdownHighlight(markdownContent)"
            >语法高亮</div>
          </div>
          <textarea 
            v-if="markdownTabView === 'source'"
            v-model="markdownContent"
            class="content-textarea"
            placeholder="Markdown内容将显示在这里..."
            readonly
            rows="13"
          ></textarea>
          <div 
            v-else-if="markdownTabView === 'preview'"
            class="markdown-highlight-container"
          >
            <div 
              v-if="markdownContent"
              class="markdown-highlight"
              v-html="highlightedMarkdown"
            ></div>
            <div v-else class="markdown-placeholder">
              转换后的Markdown内容将在这里高亮显示
            </div>
          </div>
        </div>
      
      <div v-else-if="activeTab === 'HTML'">
        <div class="html-tabs">
          <div 
            class="html-tab" 
            :class="{ active: htmlTabView === 'source' }"
            @click="htmlTabView = 'source'"
          >HTML源码</div>
          <div 
            class="html-tab" 
            :class="{ active: htmlTabView === 'preview' }"
            @click="htmlTabView = 'preview', updateHtmlPreview()"
          >HTML预览</div>
        </div>
        <textarea 
          v-if="htmlTabView === 'source'"
          v-model="htmlContent"
          class="content-textarea"
          placeholder="HTML内容将显示在这里..."
          readonly
          rows="15"
        ></textarea>
        <div v-else-if="htmlTabView === 'preview'" class="preview-container" :style="{ height: previewHeight + 'px' }">
          <iframe 
            v-if="htmlContent"
            ref="previewFrame"
            class="preview-frame"
            sandbox="allow-scripts"
          ></iframe>
          <div v-else class="preview-placeholder">
            HTML内容将在这里预览
          </div>
        </div>
      </div>
      
      <div v-else-if="activeTab === '选择器'" class="selector-content">
        <p>选择器配置区域</p>
        <div class="selector-item">
          <label>内容选择器:</label>
          <input type="text" placeholder="如: .article-content" />
        </div>
        <div class="selector-item">
          <label>标题选择器:</label>
          <input type="text" placeholder="如: h1.title" />
        </div>
        <button class="apply-btn">应用选择器</button>
      </div>
      
      <div v-else-if="activeTab === '图片'" class="image-content">
        <p>图片预览区域</p>
        <div class="image-placeholder">
          图片将在这里显示
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.main-page {
  padding: 16px;
  max-width: 1000px;
  margin: 0 auto;
}

.url-input-container {
  display: flex;
  margin-bottom: 16px;
}

.url-input {
  flex: 1;
  padding: 8px 12px;
  font-size: 14px;
  border: 1px solid #d9d9d9;
  border-radius: 4px 0 0 4px;
  outline: none;
}

.url-input:focus {
  border-color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}

.convert-btn,
.file-btn {
  padding: 8px 16px;
  background-color: #1890ff;
  color: white;
  border: none;
  cursor: pointer;
  font-size: 16px;
}

.convert-btn {
  border-radius: 0;
}

.file-btn {
  background-color: #f0f0f0;
  color: #666;
  border-radius: 0 4px 4px 0;
}

.convert-btn:hover {
  background-color: #40a9ff;
}

.file-btn:hover {
  background-color: #e0e0e0;
}

.error-message {
  color: #ff4d4f;
  margin-bottom: 16px;
  font-size: 14px;
}

.tabs {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #e0e0e0;
  margin-bottom: 16px;
}

.tab {
  padding: 8px 16px;
  cursor: pointer;
  color: #666;
  font-size: 14px;
  position: relative;
}

.tab:hover {
  color: #1890ff;
}

.tab.active {
  color: #1890ff;
  border-bottom: 2px solid #1890ff;
}

.tab-actions {
  margin-left: auto;
  display: flex;
  gap: 4px;
}

.action-btn {
  padding: 4px 8px;
  background: none;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.action-btn:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.content-container {
  height: 300px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
}

.content-textarea {
    width: 100%;
    height: 100%;
    border: none;
    padding: 16px;
    font-size: 14px;
    line-height: 1.6;
    resize: none;
    outline: none;
    font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  }
  
  .html-tabs,
  .markdown-tabs {
    display: flex;
    border-bottom: 1px solid #e0e0e0;
  }
  
  .html-tab,
  .markdown-tab {
    padding: 8px 16px;
    cursor: pointer;
    color: #666;
    font-size: 14px;
    border-bottom: 2px solid transparent;
  }
  
  .html-tab:hover,
  .markdown-tab:hover {
    color: #1890ff;
  }
  
  .html-tab.active,
  .markdown-tab.active {
    color: #1890ff;
    border-bottom-color: #1890ff;
  }
  
  .preview-container {
    width: 100%;
    border: none;
    overflow: hidden;
    position: relative;
  }
  
  .preview-frame {
    width: 100%;
    height: 100%;
    border: none;
    background-color: white;
  }
  
  .preview-placeholder,
  .markdown-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    color: #999;
    background-color: #fafafa;
  }
  
  .markdown-highlight-container {
    width: 100%;
    height: 100%;
    overflow: auto;
    background-color: #fafafa;
  }
  
  .markdown-highlight {
    padding: 16px;
    font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-wrap: break-word;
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

  @media (max-width: 768px) {
    .preview-container {
      max-height: 500px;
    }
    
    .markdown-highlight-container {
      max-height: 500px;
    }
  }

.selector-content {
  padding: 16px;
}

.selector-item {
  margin-bottom: 12px;
}

.selector-item label {
  display: inline-block;
  width: 100px;
  font-size: 14px;
  color: #333;
}

.selector-item input {
  width: 300px;
  padding: 4px 8px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
}

.apply-btn {
  margin-left: 100px;
  padding: 6px 16px;
  background-color: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.apply-btn:hover {
  background-color: #40a9ff;
}

.image-content {
  padding: 16px;
  text-align: center;
}

.image-placeholder {
    margin-top: 40px;
    padding: 40px;
    background-color: #f5f5f5;
    border-radius: 4px;
    color: #999;
  }
  
  @media (max-width: 768px) {
    .preview-container {
      max-height: 500px;
    }
  }
</style>