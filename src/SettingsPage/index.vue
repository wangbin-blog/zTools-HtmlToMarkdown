<script lang="ts" setup>
import { ref, onMounted } from 'vue';
import { Settings } from '../types';
import { DEFAULT_SETTINGS } from '../utils/defaultSettings';

// 响应式数据
const settings = ref<Settings>(DEFAULT_SETTINGS);

// 当前激活的标签页
const activeTab = ref('basic');

// 保存设置
  const handleSaveSettings = () => {
    try {
      // 保存设置到localStorage
      localStorage.setItem('settings', JSON.stringify(settings.value));
      
      if (window.ztools) {
        window.ztools.showNotification('设置保存成功');
      } else {
        alert('设置保存成功');
      }
      console.log('设置已保存:', settings.value);
      
      // 应用主题设置
      applyTheme();
      
      // 通知其他页面设置已更新
      window.dispatchEvent(new StorageEvent('storage', { 
        key: 'settings',
        newValue: JSON.stringify(settings.value)
      }));
    } catch (error) {
      console.error('保存设置失败:', error);
      if (window.ztools) {
        window.ztools.showNotification('设置保存失败');
      } else {
        alert('设置保存失败');
      }
    }
  };

// 恢复默认设置
const handleResetSettings = () => {
  if (window.ztools) {
    const confirmed = window.ztools.showMessageBox({
      type: 'warning',
      title: '恢复默认设置',
      message: '确定要恢复所有默认设置吗？',
      buttons: ['取消', '确定']
    });
    
    if (confirmed === 1) {
      resetToDefaultSettings();
    }
  } else {
    if (confirm('确定要恢复所有默认设置吗？')) {
      resetToDefaultSettings();
    }
  }
};

// 切换自定义CSS
  const toggleCustomCss = () => {
    if (!settings.value.otherOptions.useCustomCss) {
      settings.value.otherOptions.customCss = '';
    }
  };
  
  // 加载示例CSS
  const loadSampleCss = () => {
    const sampleCss = `/* 示例自定义CSS */
body {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  line-height: 1.8;
  color: #333;
  background-color: #fff;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
}

h1, h2, h3, h4, h5, h6 {
  color: #2c3e50;
  margin-top: 1.5em;
  margin-bottom: 0.5em;
}

h1 {
  font-size: 2.2em;
  border-bottom: 3px solid #3498db;
  padding-bottom: 0.3em;
}

h2 {
  font-size: 1.8em;
  border-bottom: 2px solid #3498db;
  padding-bottom: 0.2em;
}

p {
  margin-bottom: 1em;
  text-align: justify;
}

code {
  font-family: 'Courier New', Courier, monospace;
  background-color: #f8f8f8;
  padding: 2px 4px;
  border-radius: 3px;
  color: #e74c3c;
}

pre {
  background-color: #f5f5f5;
  padding: 15px;
  border-radius: 5px;
  overflow-x: auto;
  margin: 1em 0;
}

pre code {
  background-color: transparent;
  padding: 0;
  color: inherit;
}

ul, ol {
  padding-left: 2em;
  margin-bottom: 1em;
}

li {
  margin-bottom: 0.5em;
}

a {
  color: #3498db;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

img {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 1em auto;
  border-radius: 4px;
}

blockquote {
  border-left: 4px solid #3498db;
  padding-left: 1em;
  margin-left: 0;
  color: #7f8c8d;
  font-style: italic;
}

table {
  width: 100%;
  border-collapse: collapse;
  margin: 1em 0;
}

table, th, td {
  border: 1px solid #ddd;
}

th, td {
  padding: 8px 12px;
  text-align: left;
}

th {
  background-color: #f2f2f2;
  font-weight: bold;
}

tr:nth-child(even) {
  background-color: #f9f9f9;
}`;
    
    settings.value.otherOptions.customCss = sampleCss;
  };

  // 重置为默认设置
  const resetToDefaultSettings = () => {
    settings.value = { ...DEFAULT_SETTINGS };
    
    // 保存重置后的设置
    handleSaveSettings();
    
    if (window.ztools) {
      window.ztools.showNotification('已恢复默认设置');
    }
  };

// 清除缓存
const handleClearCache = () => {
  if (window.ztools) {
    const confirmed = window.ztools.showMessageBox({
      type: 'question',
      title: '清除缓存',
      message: '确定要清除所有缓存数据吗？',
      buttons: ['取消', '确定']
    });
    
    if (confirmed === 1) {
      // 在实际应用中，这里会清除缓存数据
      settings.value.otherOptions.clearCache = true;
      setTimeout(() => {
        settings.value.otherOptions.clearCache = false;
      }, 2000);
      window.ztools.showNotification('缓存已清除');
    }
  } else {
    if (confirm('确定要清除所有缓存数据吗？')) {
      settings.value.otherOptions.clearCache = true;
      setTimeout(() => {
        settings.value.otherOptions.clearCache = false;
      }, 2000);
    }
  }
};

// 导入设置
const handleImportSettings = () => {
  if (window.ztools) {
    const files = window.ztools.showOpenDialog({
      title: '导入设置',
      properties: ['openFile'],
      filters: [
        { name: 'JSON文件', extensions: ['json'] }
      ]
    });
    
    if (files && files.length > 0) {
      try {
        // 在ztools环境中读取文件
        if (window.services?.readFile) {
          const fileContent = window.services.readFile(files[0]);
          const importedSettings = JSON.parse(fileContent);
          
          // 合并导入的设置
          settings.value = {
            ...settings.value,
            convertOptions: {
              ...settings.value.convertOptions,
              ...importedSettings.convertOptions
            },
            styleOptions: {
              ...settings.value.styleOptions,
              ...importedSettings.styleOptions
            },
            turndownOptions: {
              ...settings.value.turndownOptions,
              ...importedSettings.turndownOptions
            },
            shortcuts: {
              ...settings.value.shortcuts,
              ...importedSettings.shortcuts
            },
            otherOptions: {
              ...settings.value.otherOptions,
              ...importedSettings.otherOptions
            }
          };
          
          // 保存设置
          handleSaveSettings();
          window.ztools.showNotification('设置导入成功');
        }
      } catch (error) {
        console.error('导入设置失败:', error);
        if (window.ztools) {
          window.ztools.showNotification('设置导入失败');
        }
      }
    }
  } else {
    // 浏览器环境下的导入方式
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (event) => {
      const target = event.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const content = e.target?.result as string;
            const importedSettings = JSON.parse(content);
            
            // 合并导入的设置
            settings.value = {
              ...settings.value,
              convertOptions: {
                ...settings.value.convertOptions,
                ...importedSettings.convertOptions
              },
              styleOptions: {
                ...settings.value.styleOptions,
                ...importedSettings.styleOptions
              },
              turndownOptions: {
                ...settings.value.turndownOptions,
                ...importedSettings.turndownOptions
              },
              shortcuts: {
                ...settings.value.shortcuts,
                ...importedSettings.shortcuts
              },
              otherOptions: {
                ...settings.value.otherOptions,
                ...importedSettings.otherOptions
              }
            };
            
            // 保存设置
            handleSaveSettings();
            alert('设置导入成功');
          } catch (error) {
            console.error('导入设置失败:', error);
            alert('设置导入失败，请检查文件格式');
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }
};

// 导出设置
const handleExportSettings = () => {
  try {
    const settingsJson = JSON.stringify(settings.value, null, 2);
    const fileName = `html2markdown_settings_${new Date().toISOString().split('T')[0]}.json`;
    
    if (window.ztools) {
      window.ztools.showSaveDialog({
        title: '导出设置',
        defaultPath: fileName,
        filters: [
          { name: 'JSON文件', extensions: ['json'] }
        ]
      }).then(path => {
        if (path) {
          if (window.services?.writeTextFile) {
            window.services.writeTextFile({
              path,
              content: settingsJson
            });
            window.ztools.showNotification('设置导出成功');
          }
        }
      });
    } else {
      // 浏览器环境下的导出方式
      const blob = new Blob([settingsJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 0);
    }
  } catch (error) {
    console.error('导出设置失败:', error);
    if (window.ztools) {
      window.ztools.showNotification('设置导出失败');
    } else {
      alert('设置导出失败');
    }
  }
};

// 组件挂载时加载设置
onMounted(() => {
  try {
    // 先从localStorage加载设置
    const savedSettings = localStorage.getItem('settings');
    if (savedSettings) {
      const parsedSettings = JSON.parse(savedSettings);
      // 合并保存的设置到当前设置
      settings.value = {
        ...settings.value,
        convertOptions: {
          ...settings.value.convertOptions,
          ...parsedSettings.convertOptions
        },
        styleOptions: {
          ...settings.value.styleOptions,
          ...parsedSettings.styleOptions
        },
        turndownOptions: {
          ...settings.value.turndownOptions,
          ...parsedSettings.turndownOptions
        }
      };
    }
    // 应用主题设置
    applyTheme();
  } catch (error) {
    console.error('加载设置失败:', error);
  }
});

// 应用主题设置
const applyTheme = () => {
  const theme = settings.value.styleOptions.theme;
  if (theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark-theme');
  } else {
    document.documentElement.classList.remove('dark-theme');
  }
};
</script>

<template>
  <div class="settings-page">
    <!-- 导航标签 -->
    <div class="settings-tabs">
      <div class="tab-buttons">
        <button 
          class="tab-btn" 
          :class="{ active: activeTab === 'basic' }" 
          @click="activeTab = 'basic'"
        >
          基础设置
        </button>
        <button 
          class="tab-btn" 
          :class="{ active: activeTab === 'turndown' }" 
          @click="activeTab = 'turndown'"
        >
          TurnDown设置
        </button>
        <button 
          class="tab-btn" 
          :class="{ active: activeTab === 'style' }" 
          @click="activeTab = 'style'"
        >
          界面样式
        </button>
      </div>
    </div>

    <!-- 基础设置 -->
    <div v-if="activeTab === 'basic'" class="tab-content">
      <!-- 设置卡片 - 转换选项 -->
      <div class="settings-card">
        <h3 class="card-title">转换选项</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.convertOptions.autoCopy" 
                type="checkbox"
              />
              <span>解析完成是否直接复制</span>
            </label>
          </div>
          <div class="setting-item">
            <label class="setting-label">图片路径</label>
            <input 
              v-model="settings.convertOptions.imagePath" 
              type="text" 
              class="setting-input"
              placeholder="image"
            />
          </div>
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.convertOptions.removeComments" 
                type="checkbox"
              />
              <span>移除HTML注释</span>
            </label>
            <span class="setting-desc">转换时自动移除HTML中的注释标签</span>
          </div>
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.convertOptions.preserveHtml" 
                type="checkbox"
              />
              <span>保留复杂HTML结构</span>
            </label>
            <span class="setting-desc">对于无法转换为Markdown的HTML结构保留原始代码</span>
          </div>
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.convertOptions.fixRelativeLinks" 
                type="checkbox"
              />
              <span>修复相对链接</span>
            </label>
            <span class="setting-desc">尝试将相对链接转换为绝对链接</span>
          </div>
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.convertOptions.imageDownload" 
                type="checkbox"
              />
              <span>自动下载图片</span>
            </label>
            <span class="setting-desc">将在线图片下载到本地并更新引用路径</span>
          </div>
        </div>
      </div>

      <!-- 设置卡片 - 其他选项 -->
      <div class="settings-card">
        <h3 class="card-title">其他选项</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.otherOptions.autoConvert" 
                type="checkbox"
              />
              <span>自动转换粘贴内容</span>
            </label>
            <span class="setting-desc">粘贴HTML内容时自动进行转换</span>
          </div>
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.otherOptions.showNotifications" 
                type="checkbox"
              />
              <span>显示通知消息</span>
            </label>
            <span class="setting-desc">操作完成后显示系统通知</span>
          </div>
          <div class="setting-item">
            <button 
              class="action-btn clear-btn" 
              @click="handleClearCache"
              :disabled="settings.otherOptions.clearCache"
            >
              {{ settings.otherOptions.clearCache ? '清除中...' : '清除缓存' }}</button>
            <span class="setting-desc">清除临时文件和缓存数据</span>
          </div>
        </div>
      </div>
      
      <!-- 设置卡片 - 预览设置 -->
      <div class="settings-card">
        <h3 class="card-title">预览设置</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">
              <input 
                v-model="settings.otherOptions.useCustomCss" 
                type="checkbox"
                @change="toggleCustomCss"
              />
              <span>使用自定义CSS样式</span>
            </label>
            <span class="setting-desc">在HTML预览中应用自定义CSS</span>
          </div>
          <div v-if="settings.otherOptions.useCustomCss" class="setting-item">
            <label class="setting-label">自定义CSS样式</label>
            <textarea 
              v-model="settings.otherOptions.customCss" 
              class="setting-input"
              style="height: 200px; width: 100%; font-family: monospace;"
              placeholder="在这里输入自定义CSS样式..."
            ></textarea>
            <span class="setting-desc">这些CSS将应用于HTML预览中。您可以自定义字体、颜色、边距等样式。</span>
            <div class="setting-item">
              <button class="action-btn import-btn" @click="loadSampleCss">加载示例CSS</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TurnDown设置 -->
    <div v-if="activeTab === 'turndown'" class="tab-content">
      <div class="settings-card">
        <h3 class="card-title">Markdown格式设置</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">标题样式</label>
            <select v-model="settings.turndownOptions.headingStyle" class="setting-select">
              <option value="atx">atx (#)</option>
              <option value="setext">setext (===)</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">分割线</label>
            <select v-model="settings.turndownOptions.hr" class="setting-select">
              <option value="***">***</option>
              <option value="---">---</option>
              <option value="___">___</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">列表语法</label>
            <select v-model="settings.turndownOptions.bulletListMarker" class="setting-select">
              <option value="-">-</option>
              <option value="*">*</option>
              <option value="+">+</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">代码块样式</label>
            <select v-model="settings.turndownOptions.codeBlockStyle" class="setting-select">
              <option value="indented">缩进式 (4空格)</option>
              <option value="fenced">围栏式 (```)</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">斜体语法</label>
            <select v-model="settings.turndownOptions.emDelimiter" class="setting-select">
              <option value="_">_ (下划线)</option>
              <option value="*">* (星号)</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">代码块语法</label>
            <select v-model="settings.turndownOptions.fence" class="setting-select">
              <option value="```">``` (三个反引号)</option>
              <option value="~~~">~~~ (三个波浪号)</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">加粗语法</label>
            <select v-model="settings.turndownOptions.strongDelimiter" class="setting-select">
              <option value="**">** (双星号)</option>
              <option value="__">__ (双下划线)</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">链接样式</label>
            <select v-model="settings.turndownOptions.linkStyle" class="setting-select">
              <option value="inlined">内联式 ([text](url))</option>
              <option value="referenced">引用式 ([text][id])</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">链接引用样式</label>
            <select v-model="settings.turndownOptions.linkReferenceStyle" class="setting-select">
              <option value="full">完整 (完整URL作为ID)</option>
              <option value="collapsed">折叠 ([id]: url)</option>
              <option value="shortcut">快捷 ([text]: url)</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <!-- 界面样式设置 -->
    <div v-if="activeTab === 'style'" class="tab-content">
      <div class="settings-card">
        <h3 class="card-title">界面样式</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">主题模式</label>
            <select v-model="settings.styleOptions.theme" class="setting-select">
              <option value="light">浅色模式</option>
              <option value="dark">深色模式</option>
              <option value="auto">跟随系统</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">字体大小 ({{ settings.styleOptions.fontSize }}px)</label>
            <input 
              v-model.number="settings.styleOptions.fontSize" 
              type="range" 
              min="12" 
              max="20" 
              class="setting-range"
            />
          </div>
          <div class="setting-item">
            <label class="setting-label">行高 ({{ settings.styleOptions.lineHeight }})</label>
            <input 
              v-model.number="settings.styleOptions.lineHeight" 
              type="range" 
              min="1.0" 
              max="2.0" 
              step="0.1" 
              class="setting-range"
            />
          </div>
        </div>
      </div>

      <!-- 设置卡片 - 快捷键 -->
      <div class="settings-card">
        <h3 class="card-title">快捷键设置 (仅作参考)</h3>
        <div class="card-content">
          <div class="setting-item">
            <label class="setting-label">执行转换</label>
            <div class="shortcut-display">{{ settings.shortcuts.convert }}</div>
          </div>
          <div class="setting-item">
            <label class="setting-label">复制结果</label>
            <div class="shortcut-display">{{ settings.shortcuts.copy }}</div>
          </div>
          <div class="setting-item">
            <label class="setting-label">保存文件</label>
            <div class="shortcut-display">{{ settings.shortcuts.save }}</div>
          </div>
          <p class="note">注：完整的快捷键设置需要通过uTools主界面配置</p>
        </div>
      </div>

      <!-- 设置卡片 - 数据管理 -->
      <div class="settings-card">
        <h3 class="card-title">数据管理</h3>
        <div class="card-content">
          <div class="setting-item">
            <button class="action-btn import-btn" @click="handleImportSettings">导入设置</button>
            <span class="setting-desc">从JSON文件导入设置配置</span>
          </div>
          <div class="setting-item">
            <button class="action-btn export-btn" @click="handleExportSettings">导出设置</button>
            <span class="setting-desc">将当前设置导出为JSON文件</span>
          </div>
          <div class="setting-item">
            <button class="action-btn reset-btn" @click="handleResetSettings">恢复默认设置</button>
            <span class="setting-desc">恢复所有默认配置选项</span>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 底部操作按钮 -->
    <div class="bottom-actions">
      <button class="save-all-btn" @click="handleSaveSettings">保存</button>
    </div>
  </div>
</template>

<style scoped>
.settings-page {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

/* 标签页样式 */
.settings-tabs {
  margin-bottom: 24px;
}

.tab-buttons {
  display: flex;
  border-bottom: 2px solid #f0f0f0;
}

.tab-btn {
  padding: 12px 24px;
  background: none;
  border: none;
  font-size: 16px;
  cursor: pointer;
  color: #666;
  border-bottom: 2px solid transparent;
  transition: all 0.3s ease;
}

.tab-btn:hover {
  color: #1890ff;
}

.tab-btn.active {
  color: #1890ff;
  border-bottom-color: #1890ff;
  font-weight: 500;
}

.tab-content {
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.settings-card {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  margin-bottom: 24px;
  overflow: hidden;
}

.card-title {
  background-color: #fafafa;
  padding: 16px 20px;
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  color: #333;
  border-bottom: 1px solid #f0f0f0;
}

.card-content {
  padding: 20px;
}

.setting-item {
  margin-bottom: 20px;
}

.setting-item:last-child {
  margin-bottom: 0;
}

.setting-label {
  display: flex;
  align-items: center;
  margin-bottom: 6px;
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.setting-label input[type="checkbox"] {
  margin-right: 8px;
}

.setting-desc {
  font-size: 13px;
  color: #666;
  margin-left: 24px;
}

.setting-input,
.setting-select {
  width: 200px;
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 14px;
  margin-bottom: 6px;
}

.setting-input:focus,
.setting-select:focus {
  border-color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
  outline: none;
}

.setting-range {
  width: 200px;
  margin-bottom: 6px;
}

/* 修复在dark模式下的样式 */
:root.dark-theme .settings-card {
  background: #1f1f1f;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

:root.dark-theme .card-title {
  background-color: #2a2a2a;
  border-bottom-color: #3a3a3a;
  color: #fff;
}

:root.dark-theme .setting-label {
  color: #e0e0e0;
}

:root.dark-theme .setting-desc {
  color: #aaa;
}

:root.dark-theme .shortcut-display {
  background-color: #3a3a3a;
  border-color: #4a4a4a;
  color: #e0e0e0;
}

:root.dark-theme .note {
  color: #888;
}

.shortcut-display {
  display: inline-block;
  background-color: #f5f5f5;
  padding: 4px 12px;
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 13px;
  color: #666;
  border: 1px solid #d9d9d9;
}

.note {
  font-size: 13px;
  color: #999;
  margin-top: 12px;
  padding-left: 24px;
}

.action-btn {
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  border: none;
  margin-bottom: 6px;
}

.clear-btn {
  background-color: #ff7875;
  color: white;
}

.clear-btn:hover:not(:disabled) {
  background-color: #ff4d4f;
}

.clear-btn:disabled {
  background-color: #d9d9d9;
  cursor: not-allowed;
}

.import-btn {
  background-color: #40a9ff;
  color: white;
}

.import-btn:hover {
  background-color: #1890ff;
}

.export-btn {
  background-color: #52c41a;
  color: white;
}

.export-btn:hover {
  background-color: #73d13d;
}

.reset-btn {
  background-color: #faad14;
  color: white;
}

.reset-btn:hover {
  background-color: #ffc53d;
}

.bottom-actions {
  text-align: center;
  margin-top: 32px;
  margin-bottom: 16px;
}

.save-all-btn {
  padding: 10px 32px;
  background-color: #1890ff;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  cursor: pointer;
  font-weight: 500;
}

.save-all-btn:hover {
  background-color: #40a9ff;
}

/* 深色主题样式 */
.dark-theme {
  --bg-color: #1f1f1f;
  --text-color: #e0e0e0;
  --card-bg: #2d2d2d;
  --border-color: #404040;
  --hover-bg: #3d3d3d;
}

.dark-theme .settings-page {
  background-color: var(--bg-color);
  color: var(--text-color);
}

.dark-theme .setting-card {
  background-color: var(--card-bg);
  border-color: var(--border-color);
}

.dark-theme .tab-btn {
  color: #999;
}

.dark-theme .tab-btn.active {
  color: #1890ff;
  border-color: #1890ff;
}

.dark-theme .setting-input,
.dark-theme .setting-select {
  background-color: var(--card-bg);
  color: var(--text-color);
  border-color: var(--border-color);
}

.dark-theme .setting-input:focus,
.dark-theme .setting-select:focus {
  border-color: #1890ff;
}

.dark-theme .setting-label {
  color: var(--text-color);
}

.dark-theme .setting-desc {
  color: #999;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .settings-page {
    padding: 8px;
  }
  
  .card-content {
    padding: 16px;
  }
  
  .setting-input,
  .setting-select,
  .setting-range {
    width: 100%;
    max-width: 280px;
  }
  
  .save-all-btn {
    padding: 12px 24px;
    width: 100%;
    max-width: 300px;
  }
}
</style>