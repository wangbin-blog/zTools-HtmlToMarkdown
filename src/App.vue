<script lang="ts" setup>
import { onMounted, ref, provide, watch } from 'vue';
import MainPage from './MainPage/index.vue'
import BatchPage from './BatchPage/index.vue'
import BatchConvertPage from './BatchConvertPage/index.vue'
import RulesPage from './RulesPage/index.vue'
import SettingsPage from './SettingsPage/index.vue'
import UrlConvertPage from './UrlConvertPage/index.vue'

const currentPage = ref('main')
const enterAction = ref<{ code?: string; payload?: any; type?: string }>({})

// 从types文件导入规则接口定义
import { Rule } from './types';

// 从外部文件导入默认规则
import { DEFAULT_RULES } from './utils/defaultRules';

// 从convertUtils导入setGlobalRules函数
import { setGlobalRules } from './utils/convertUtils';

// 共享规则状态
const rulesList = ref<Rule[]>(DEFAULT_RULES);

// 更新规则列表的方法
const updateRulesList = (newRules: Rule[]) => {
  rulesList.value = newRules;
};

// 提供规则和更新方法给子组件
provide('rulesList', rulesList);
provide('updateRulesList', updateRulesList);

onMounted(() => {
  // 将规则传递给全局转换器
  setGlobalRules(rulesList.value);
  
  // 监听规则变化，实时更新转换器的规则
  watch(rulesList, (newRules) => {
    setGlobalRules(newRules);
  }, { deep: true });
  
  // 检查是否在ztools环境中
  if (window.ztools) {
    window.ztools.onPluginEnter((action) => {
      // 根据不同的code显示不同的页面
      if (action.code === 'urlConvert') {
        // 对于URL转换，特殊处理，跳转到专门的转换页面
        currentPage.value = 'urlConvert'
      } else if (['main', 'fileConvert'].includes(action.code)) {
        currentPage.value = 'main'
      } else if (action.code === 'batchConvert') {
        currentPage.value = 'batch'
      }
      enterAction.value = action
    })
    
    // 支持ztools的窗口分离
    window.ztools.onPluginDetach(() => {
      console.log('插件分离为独立窗口')
    })
  }
})

// 页面切换函数
const switchPage = (page: string) => {
  currentPage.value = page
}

// 处理页面关闭事件
const handleClosePage = () => {
  // 可以在这里添加关闭页面的逻辑
  // 在普通环境中，可能需要切换到其他页面
  currentPage.value = 'main'
}
</script>

<template>
  <div class="app">
    <!-- 导航栏 -->
    <nav class="nav">
      <div class="nav-item" :class="{ active: currentPage === 'main' }" @click="switchPage('main')">首页</div>
      <div class="nav-item" :class="{ active: currentPage === 'batch' }" @click="switchPage('batch')">批量URL</div>
      <!-- <div class="nav-item" :class="{ active: currentPage === 'batchConvert' }" @click="switchPage('batchConvert')">批量内容</div> -->
      <div class="nav-item" :class="{ active: currentPage === 'rules' }" @click="switchPage('rules')">规则</div>
      <!-- <div class="nav-item" :class="{ active: currentPage === 'settings' }" @click="switchPage('settings')">设置</div> -->
      <div class="nav-item help" @click="switchPage('about')">关于</div>
    </nav>
    
    <!-- 主内容区域 -->
    <main class="content">
      <MainPage v-if="currentPage === 'main'" :enterAction="enterAction" />
      <BatchPage v-if="currentPage === 'batch'" />
      <BatchConvertPage v-if="currentPage === 'batchConvert'" />
      <RulesPage v-if="currentPage === 'rules'" />
      <SettingsPage v-if="currentPage === 'settings'" />
      <UrlConvertPage v-if="currentPage === 'urlConvert'" :enterAction="enterAction" @close-page="handleClosePage" />
      
      <div v-if="currentPage === 'about'" class="page">
        <h2>关于</h2>
        <p>HTML转Markdown工具 v1.0.0</p>
        <p>一个简单易用的HTML到Markdown转换工具</p>
        <h2>帮助</h2>
        <p>使用说明：</p>
        <ul>
          <li>首页：输入URL或HTML内容进行转换</li>
          <li>批量：支持多个链接或文件的批量转换</li>
          <li>规则：管理网站解析规则</li>
        </ul>
      </div>     
    </main>
  </div>
</template>

<style>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.nav {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 16px;
  background-color: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.nav-item {
  padding: 0 12px;
  height: 100%;
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #333;
  font-size: 13px;
  position: relative;
}

.nav-item:hover {
  color: #1890ff;
  background-color: rgba(24, 144, 255, 0.05);
}

.nav-item.active {
  color: #1890ff;
  border-bottom: 2px solid #1890ff;
  background-color: rgba(24, 144, 255, 0.05);
}

/* 深色主题支持 */
.dark-theme {
  --bg-color: #1f1f1f;
  --text-color: #e0e0e0;
  --nav-bg: #2d2d2d;
  --nav-border: #404040;
  --content-bg: #1f1f1f;
}

.dark-theme .app {
  background-color: var(--bg-color);
}

.dark-theme .nav {
  background-color: var(--nav-bg);
  border-bottom-color: var(--nav-border);
}

.dark-theme .nav-item {
  color: var(--text-color);
}

.dark-theme .nav-item:hover {
  background-color: rgba(24, 144, 255, 0.1);
}

.dark-theme .nav-item.active {
  background-color: rgba(24, 144, 255, 0.1);
}

.dark-theme .content {
  background-color: var(--content-bg);
  color: var(--text-color);
}

.dark-theme .page h2,
.dark-theme .page p,
.dark-theme .page ul {
  color: var(--text-color);
}

.nav-item.help {
  margin-left: auto;
}

.content {
  flex: 1;
  overflow: auto;
  padding: 16px;
}

.page {
  padding: 16px;
}
</style>
