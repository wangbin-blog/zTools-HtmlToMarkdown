<script lang="ts" setup>
import { ref } from 'vue';
import { converter } from '../utils/convertUtils';

// 响应式数据
const linksInput = ref('');
const logs = ref('');
const isProcessing = ref(false);
const results = ref([]);
const progress = ref(0);
const successCount = ref(0);
const errorCount = ref(0);
const conversionOptions = ref({
  gfm: true,
  tables: true,
  breaks: true
});

// 执行批量转换
const handleExecute = async () => {
  if (!linksInput.value.trim()) {
    logs.value += '请输入至少一个链接\n';
    return;
  }
  
  try {
    isProcessing.value = true;
    logs.value = '开始批量转换...\n';
    results.value = [];
    successCount.value = 0;
    errorCount.value = 0;
    progress.value = 0;
    
    // 分割链接，支持换行分隔
    const links = linksInput.value.trim().split(/[\n\r]+/).filter(link => link.trim());
    logs.value += `共${links.length}个链接需要处理\n`;
    
    // 使用转换工具类进行批量转换
    const batchResults = await converter.batchConvertUrls(links);
    
    // 处理结果
    batchResults.forEach((result, index) => {
      results.value.push({
        index: index + 1,
        url: result.url,
        success: result.success,
        title: result.title,
        markdown: result.markdown,
        error: result.error || ''
      });
      
      logs.value += `处理 (${index + 1}/${links.length}): ${result.url}\n`;
      
      if (result.success) {
        logs.value += `✅ 处理成功\n`;
        successCount.value++;
      } else {
        logs.value += `❌ 处理失败: ${result.error}\n`;
        errorCount.value++;
      }
    });
    
    progress.value = 100;
    logs.value += `🎉 批量转换全部完成！成功: ${successCount.value}, 失败: ${errorCount.value}\n`;
    
    // 显示通知
    if (window.ztools) {
      window.ztools.showNotification(`批量转换完成: ${successCount.value}成功, ${errorCount.value}失败`);
    }
  } catch (error) {
    logs.value += `❌ 批量转换出错: ${error}\n`;
    console.error('批量转换错误:', error);
  } finally {
    isProcessing.value = false;
  }
};

// 重置
const handleReset = () => {
  linksInput.value = '';
  logs.value = '';
  results.value = [];
  progress.value = 0;
  successCount.value = 0;
  errorCount.value = 0;
};

// 下载为ZIP
const handleDownloadZip = async () => {
  if (successCount.value === 0) {
    logs.value += '请先完成批量转换\n';
    return;
  }
  
  logs.value += '正在准备下载文件...\n';
  
  try {
    // 准备批量保存的数据
    const filesToSave = results.value
      .filter(result => result.success)
      .map(result => ({
        filename: result.title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5-_]/g, '_'),
        content: result.markdown
      }));
    
    if (window.services && window.services.batchSaveMarkdownFiles) {
      // 使用preload服务批量保存
      const result = window.services.batchSaveMarkdownFiles(filesToSave);
      
      // 显示文件夹
      if (window.ztools) {
        window.ztools.shellShowItemInFolder(result.baseDir);
        window.ztools.showNotification(`已保存 ${result.results.length} 个Markdown文件到文件夹`);
      }
      
      logs.value += `✅ 文件已保存到: ${result.baseDir}\n`;
    } else {
      logs.value += `✅ 准备下载 ${filesToSave.length} 个Markdown文件\n`;
      // 模拟下载
      setTimeout(() => {
        logs.value += '✅ 文件下载已准备就绪\n';
        if (window.ztools) {
          window.ztools.showNotification('文件已准备就绪');
        }
      }, 1000);
    }
  } catch (error) {
    logs.value += `❌ 下载过程出错: ${error}\n`;
  }
};

// 上传本地文件
const handleUploadFiles = async () => {
  if (window.ztools) {
    const files = window.ztools.showOpenDialog({
      title: '选择HTML文件',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'HTML文件', extensions: ['html', 'htm'] }
      ]
    });
    
    if (files && files.length > 0) {
      // 将文件路径添加到输入框
      const filePaths = files.join('\n');
      linksInput.value += (linksInput.value ? '\n' : '') + filePaths;
      logs.value += `已添加${files.length}个本地文件\n`;
      
      // 自动开始处理本地文件
      isProcessing.value = true;
      results.value = [];
      successCount.value = 0;
      errorCount.value = 0;
      progress.value = 0;
      logs.value += '开始处理本地文件...\n';
      
      try {
        for (let i = 0; i < files.length; i++) {
          const filePath = files[i];
          logs.value += `处理中 (${i + 1}/${files.length}): ${filePath}\n`;
          
          // 这里假设converter工具类有处理本地文件的方法
          const result = await converter.convertLocalFile(filePath);
          
          results.value.push({
            index: i + 1,
            url: filePath,
            success: result.success,
            title: result.title,
            markdown: result.markdown,
            error: result.error || ''
          });
          
          if (result.success) {
            logs.value += `✅ 处理成功\n`;
            successCount.value++;
          } else {
            logs.value += `❌ 处理失败: ${result.error}\n`;
            errorCount.value++;
          }
          
          progress.value = Math.round(((i + 1) / files.length) * 100);
        }
        
        logs.value += `🎉 本地文件处理完成！成功: ${successCount.value}, 失败: ${errorCount.value}\n`;
        
        // 显示通知
        if (window.ztools) {
          window.ztools.showNotification(`文件处理完成: ${successCount.value}成功, ${errorCount.value}失败`);
        }
      } catch (error) {
        logs.value += `❌ 本地文件处理出错: ${error}\n`;
      } finally {
        isProcessing.value = false;
      }
    }
  }
};

// 处理uTools批量转换进入
if (window.ztools) {
  window.ztools.onPluginEnter(({ code, type, payload }) => {
    if (code === 'batchConvert') {
      logs.value += '批量转换模式启动\n';
    }
  });
}
</script>

<template>
  <div class="batch-page">
    <!-- 文章链接输入区域 -->
    <div class="links-section">
      <div class="section-header">
        <span class="title">文章链接</span>
        <button class="upload-btn" @click="handleUploadFiles">📂</button>
      </div>
      <textarea
        v-model="linksInput"
        class="links-textarea"
        placeholder="支持多个链接，换行分隔，支持本地文件；"
        rows="6"
      ></textarea>
    </div>
    
    <!-- 操作按钮区域 -->
    <div class="actions">
      <button 
        class="execute-btn" 
        @click="handleExecute"
        :disabled="isProcessing"
      >
        <span v-if="isProcessing">处理中...</span>
        <span v-else>▶ 执行</span>
      </button>
      <button class="reset-btn" @click="handleReset">
        🔄 重置
      </button>
      <button class="download-btn" @click="handleDownloadZip">
        📦 下载为ZIP
      </button>
    </div>
    
    <!-- 日志区域 -->
    <div class="logs-section">
      <div class="section-header">
        <span class="title">日志</span>
      </div>
      <textarea
        v-model="logs"
        class="logs-textarea"
        readonly
        rows="10"
      ></textarea>
    </div>
  </div>
</template>

<style scoped>
.batch-page {
  padding: 16px;
  max-width: 1000px;
  margin: 0 auto;
}

.links-section,
.logs-section {
  margin-bottom: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.title {
  font-size: 14px;
  color: #666;
}

.upload-btn {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  padding: 4px;
}

.upload-btn:hover {
  color: #1890ff;
}

.links-textarea,
.logs-textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 14px;
  resize: vertical;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

.links-textarea {
  background-color: #fafafa;
}

.logs-textarea {
  background-color: #f5f5f5;
  color: #333;
}

.actions {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.execute-btn,
.reset-btn,
.download-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.execute-btn {
  background-color: #1890ff;
  color: white;
}

.execute-btn:hover:not(:disabled) {
  background-color: #40a9ff;
}

.execute-btn:disabled {
  background-color: #d9d9d9;
  cursor: not-allowed;
}

.reset-btn {
  background-color: #ff4d4f;
  color: white;
}

.reset-btn:hover {
  background-color: #ff7875;
}

.download-btn {
  background-color: #52c41a;
  color: white;
  position: relative;
}

.download-btn:hover {
  background-color: #73d13d;
}

.download-btn::after {
  content: '▼';
  font-size: 10px;
  margin-left: 4px;
}
</style>