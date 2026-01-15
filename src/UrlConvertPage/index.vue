<template>
  <div class="url-convert-page">
    <div class="progress-container">
      <h2 class="title">URL转Markdown转换中...</h2>
      <div class="url-display">{{ url }}</div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progress + '%' }"></div>
      </div>
      <p class="progress-text">{{ progressText }}</p>
      <p v-if="notification" class="notification-message">{{ notification }}</p>
      <p v-if="error" class="error-message">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { converter, createConverterWithOptions } from '../utils/convertUtils.js'

// 响应式数据
const url = ref('')
const progress = ref(0)
const progressText = ref('准备中...')
const error = ref('')
const markdownResult = ref('')
const notification = ref('')
const currentConverter = ref(converter)

// 从父组件接收数据
const props = defineProps({
  enterAction: {
    type: Object,
    default: () => ({})
  }
})

// 从enterAction中提取URL
function extractUrlFromAction() {
  if (props.enterAction && props.enterAction.payload) {
    // 尝试从不同位置获取URL
    return props.enterAction.payload.text || props.enterAction.payload || ''
  }
  return ''
}

// 转换完成后的事件
const emit = defineEmits(['conversionComplete', 'closePage'])

// 显示通知
function showNotification(message) {
  notification.value = message
  
  // 在uTools环境中显示通知
  if (window.ztools) {
    window.ztools.showNotification(message)
  }
}

// 关闭页面
function closePage() {
  if (window.ztools) {
    // 退出插件模式，关闭页面
    utools.outPlugin(true)
  } else {
    // 在普通环境中，通知父组件关闭
    emit('closePage')
  }
}

// 开始转换过程
async function startConversion() {
  try {
    progress.value = 10
    progressText.value = '正在获取页面内容...'
    
    // 模拟进度更新
    await updateProgress(30, '正在解析HTML...')
    
    // 调用转换工具
    await convertUrlToMarkdown()
    
    await updateProgress(80, '正在格式化Markdown...')
    await updateProgress(90, '正在复制结果到剪贴板...')
    
    // 复制到剪贴板
    await copyToClipboard(markdownResult.value)
    
    await updateProgress(100, '转换完成！')
    
    // 显示通知
    showNotification('转换成功，已复制到剪贴板！')
    
    // 通知父组件转换完成
    emit('conversionComplete', {
      success: true,
      result: markdownResult.value
    })
    // 关闭页面
    closePage()
    
  } catch (err) {
    error.value = `转换失败: ${err.message || '未知错误'}`
    progressText.value = '转换失败'
    
    emit('conversionComplete', {
      success: false,
      error: error.value
    })
  }
}

// 模拟进度更新
async function updateProgress(newProgress, text) {
  return new Promise((resolve) => {
    const duration = 500 // 动画持续时间
    const steps = 10
    const stepDuration = duration / steps
    const progressIncrement = (newProgress - progress.value) / steps
    
    let currentStep = 0
    const interval = setInterval(() => {
      currentStep++
      progress.value += progressIncrement
      
      if (currentStep >= steps) {
        clearInterval(interval)
        progress.value = newProgress
        progressText.value = text
        resolve()
      }
    }, stepDuration)
  })
}

// 转换URL到Markdown
async function convertUrlToMarkdown() {
  // 使用当前配置的转换器
  const result = await currentConverter.value.convertUrlToMarkdown(url.value)
  
  markdownResult.value = result.markdown
  
  if (!markdownResult.value || markdownResult.value.trim() === '') {
    throw new Error('转换失败，未能生成有效的Markdown内容')
  }
}

// 复制到剪贴板
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch (err) {
    // 降级方案
    const textArea = document.createElement('textarea')
    textArea.value = text
    document.body.appendChild(textArea)
    textArea.select()
    document.execCommand('copy')
    document.body.removeChild(textArea)
  }
}

// 加载设置中的配置选项
function loadSettings() {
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
    }
  } catch (error) {
    console.error('加载设置失败:', error);
  }
}

// 组件初始化时调用
onMounted(() => {
  // 加载设置并初始化转换器
  loadSettings();
  
  // 初始化时检查是否有URL需要转换
  const extractedUrl = extractUrlFromAction()
  if (extractedUrl) {
    url.value = extractedUrl
    startConversion()
  }
})

// 监听enterAction变化
watch(() => props.enterAction, (newAction) => {
  if (newAction) {
    const extractedUrl = extractUrlFromAction()
    if (extractedUrl && extractedUrl !== url.value) {
      url.value = extractedUrl
      startConversion()
    }
  }
}, { deep: true })
</script>

<style scoped>
.url-convert-page {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 20px;
  background-color: #f5f5f5;
}

.progress-container {
  width: 100%;
  max-width: 600px;
  background: white;
  border-radius: 8px;
  padding: 30px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.title {
  text-align: center;
  margin-bottom: 20px;
  color: #333;
  font-size: 24px;
}

.url-display {
  background-color: #f8f9fa;
  padding: 10px;
  border-radius: 4px;
  margin-bottom: 20px;
  word-break: break-all;
  font-size: 14px;
  color: #666;
}

.progress-bar {
  width: 100%;
  height: 20px;
  background-color: #e9ecef;
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 15px;
}

.progress-fill {
  height: 100%;
  background-color: #4caf50;
  transition: width 0.3s ease;
}

.progress-text {
  text-align: center;
  color: #555;
  margin-bottom: 10px;
}

.error-message {
  color: #f44336;
  text-align: center;
  padding: 10px;
  background-color: #ffebee;
  border-radius: 4px;
}

.notification-message {
  color: #4caf50;
  text-align: center;
  padding: 10px;
  background-color: #e8f5e9;
  border-radius: 4px;
  font-weight: bold;
}
</style>