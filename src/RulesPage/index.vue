<script lang="ts" setup>
import { ref, onMounted, inject } from 'vue';
import { DEFAULT_RULES } from '../utils/defaultRules';

// 规则接口定义
interface Rule {
  id: string;
  name: string;
  urlPattern: string;
  imageSelector?: string;
  innerSelector?: string;
  titleRule?: string;
  parser?: 'http' | 'uBrowser';
  requestMethod?: string;
  encoding?: string;
  timeout?: number;
  headers?: string;
  cookie?: string;
  userAgent?: string;
}

// 响应式数据
const searchKeyword = ref('');
// 从父组件注入规则列表和更新方法
const rulesList = inject('rulesList');
const updateRulesList = inject('updateRulesList');

// 类型断言
const typedRulesList = rulesList as any;
const typedUpdateRulesList = updateRulesList as (rules: Rule[]) => void;
const filteredRules = ref<any[]>([]);
const showAddRuleDialog = ref(false);
const editingRule = ref<Rule | null>(null);

// 新增规则表单数据
const ruleForm = ref<Rule>({
  id: '',
  name: '默认规则',
  urlPattern: '',
  innerSelector: '',
  titleRule: '',
  parser: 'http',
  requestMethod: 'GET',
  encoding: 'utf-8',
  timeout: 5000,
  headers: '{}',
  cookie: '',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
});
// 过滤规则
const filterRules = () => {
    if (!searchKeyword.value.trim()) {
      filteredRules.value = [...typedRulesList.value];
      return;
    }
    
    const keyword = searchKeyword.value.toLowerCase();
    filteredRules.value = typedRulesList.value.filter(rule => 
      rule.name.toLowerCase().includes(keyword) || 
      rule.urlPattern.toLowerCase().includes(keyword)
    );
  };

  // 添加新规则
  const handleAddRule = () => {
    editingRule.value = null;
    ruleForm.value = {
      id: '',
      name: '默认规则',
      urlPattern: '',
      innerSelector: '',
      titleRule: '',
      parser: 'http',
      requestMethod: 'GET',
      encoding: 'utf-8',
      timeout: 5000,
      headers: '{}',
      cookie: '',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    };
    showAddRuleDialog.value = true;
  };

// 编辑规则
const handleEditRule = (rule: Rule) => {
  editingRule.value = rule;
  ruleForm.value = { ...rule };
  showAddRuleDialog.value = true;
};

// 删除规则
const handleDeleteRule = (ruleId: string) => {
  if (window.ztools) {
    const confirmed = window.ztools.showMessageBox({
      type: 'question',
      title: '确认删除',
      message: '确定要删除这条规则吗？',
      buttons: ['取消', '确定']
    });
    
    if (confirmed === 1) {
      const updatedRules = typedRulesList.value.filter((rule: Rule) => rule.id !== ruleId);
      typedUpdateRulesList(updatedRules);
      filterRules();
    }
  } else {
    // 浏览器环境下的简单确认
    if (confirm('确定要删除这条规则吗？')) {
      const updatedRules = typedRulesList.value.filter((rule: Rule) => rule.id !== ruleId);
      typedUpdateRulesList(updatedRules);
      filterRules();
    }
  }
};

// 保存规则
const handleSaveRule = () => {
  if (!ruleForm.value.name.trim() || !ruleForm.value.urlPattern.trim()) {
    alert('请填写规则名称和URL规则');
    return;
  }
  
  const updatedRules = [...typedRulesList.value];
  
  if (editingRule.value) {
    // 更新现有规则
    const index = updatedRules.findIndex(rule => rule.id === editingRule.value!.id);
    if (index !== -1) {
      updatedRules[index] = { ...ruleForm.value };
    }
  } else {
    // 添加新规则
    const newRule = {
      ...ruleForm.value,
      id: Date.now().toString()
    };
    updatedRules.push(newRule);
  }
  
  // 使用注入的方法更新规则列表
  typedUpdateRulesList(updatedRules);
  filterRules();
  showAddRuleDialog.value = false;
  
  if (window.ztools) {
    window.ztools.showNotification(editingRule.value ? '规则更新成功' : '规则添加成功');
  }
};

// 重置规则列表
const handleResetRules = () => {
  if (window.ztools) {
    const confirmed = window.ztools.showMessageBox({
      type: 'warning',
      title: '重置规则',
      message: '确定要重置所有规则吗？这将恢复默认规则列表。',
      buttons: ['取消', '确定']
    });
    
    if (confirmed === 1) {
      resetToDefaultRules();
    }
  } else {
    if (confirm('确定要重置所有规则吗？')) {
      resetToDefaultRules();
    }
  }
};

// 重置为默认规则
const resetToDefaultRules = () => {
  const defaultRules: Rule[] = DEFAULT_RULES;
  
  typedUpdateRulesList(defaultRules);
  filterRules();
};


// 组件挂载时初始化
onMounted(() => {
  filterRules();
  
  // 在实际应用中，这里会从utools的数据库加载规则
  // const savedRules = window.ztools?.db?.allDocs('rules/');
  // if (savedRules && savedRules.length > 0) {
  //   rulesList.value = savedRules.map(doc => doc.value);
  //   filterRules();
  // }
});
</script>

<template>
  <div class="rules-page">
    <!-- 搜索和操作栏 -->
    <div class="search-bar">
      <div class="search-input-wrapper">
        <input
          v-model="searchKeyword"
          type="text"
          placeholder="请输入规则名称"
          class="search-input"
          @input="filterRules"
        />
        <button class="search-btn">🔍</button>
      </div>
      <div class="actions">
        <button class="reset-btn" @click="handleResetRules">🔄</button>
        <button class="add-btn" @click="handleAddRule">➕</button>
      </div>
    </div>
    <!-- 规则列表 -->
    <div class="rules-list">
      <div v-for="rule in filteredRules" :key="rule.id" class="rule-item">
        <div class="rule-info">
          <div class="rule-name">{{ rule.name }}</div>
          <div class="rule-pattern">{{ rule.urlPattern }}</div>
      </div>
      <div class="rule-actions">
          <button class="edit-btn" @click="handleEditRule(rule)">✏️</button>
          <button class="delete-btn" @click="handleDeleteRule(rule.id)">🗑️</button>
        </div>
      </div>
      <div v-if="filteredRules.length === 0" class="empty-state">
        没有找到匹配的规则
      </div>
    </div>
    <!-- 新增/编辑规则弹窗 -->
    <div v-if="showAddRuleDialog" class="dialog-overlay">
      <div class="dialog">
        <div class="dialog-header">
          <h3>{{ editingRule ? '编辑规则' : '新增规则' }}</h3>
          <button class="close-btn" @click="showAddRuleDialog = false">×</button>
        </div>
        <div class="dialog-body">
          <div class="form-item">
            <label>名称</label>
            <input v-model="ruleForm.name" type="text" placeholder="规则名称" />
          </div>
          <div class="form-item">
            <label>url规则</label>
            <input v-model="ruleForm.urlPattern" type="text" placeholder="正则表达式" />
          </div>
          <div class="form-item">
            <label>内容css选择器</label>
            <input v-model="ruleForm.innerSelector" type="text" placeholder="如: .article-content" />
          </div>
          <div class="form-item">
            <label>image/img标签资源属性</label>
            <input v-model="ruleForm.imageSelector" type="text" />
          </div>
          <div class="form-item">
            <label>标题规则</label>
            <input v-model="ruleForm.titleRule" type="text" placeholder="如果不输入，将使用网页标题" />
          </div>
          <div class="form-item">
            <div class="hint">🔹 解析规则</div>
          </div>
          <div class="form-item advanced-section" >
            <div class="hint warning">⚠️ 下面是高级选项，请谨慎修改</div>
          </div>
          <div  class="advanced-options">
            <div class="form-item">
              <label>解析器选择</label>
              <div class="radio-group">
                <label class="radio-label">
                  <input v-model="ruleForm.parser" type="radio" value="http" /> http
                </label>
                <label class="radio-label">
                  <input v-model="ruleForm.parser" type="radio" value="uBrowser" /> uBrowser
                </label>
              </div>
              <p class="help-text">如果是服务端渲染，优先选择http，如果是客户端渲染，可以尝试uBrowser</p>
            </div>
            <div class="form-item">
              <label>url规则</label>
              <input v-model="ruleForm.urlPattern" type="text" />
              <p class="help-text">非必填项，此处是js，返回一个字符串</p>
            </div>
            <div class="form-item">
              <label>请求方式</label>
              <select v-model="ruleForm.requestMethod">
                <option value="GET">GET</option>
                <option value="POST">POST</option>
              </select>
            </div>
            <div class="form-item">
              <label>编码</label>
              <input v-model="ruleForm.encoding" type="text" />
            </div>
            <div class="form-item">
              <label>超时时间</label>
              <input v-model.number="ruleForm.timeout" type="number" />
            </div>
            <div class="form-item">
              <label>请求头</label>
              <input v-model="ruleForm.headers" type="text" placeholder="{}" />
            </div>
            <div class="form-item">
              <label>cookie</label>
              <input v-model="ruleForm.cookie" type="text" placeholder="Cookie字符串" />
            </div>
            <div class="form-item">
              <label>User-Agent</label>
              <input v-model="ruleForm.userAgent" type="text" />
            </div>
          </div>
        </div>
        <div class="dialog-footer">
          <button class="cancel-btn" @click="showAddRuleDialog = false">取消</button>
          <button class="save-btn" @click="handleSaveRule">{{ editingRule ? '保存' : '新增' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rules-page {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

.search-bar {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
  gap: 12px;
}

.search-input-wrapper {
  flex: 1;
  display: flex;
}

.search-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px 0 0 4px;
  font-size: 14px;
  outline: none;
}

.search-input:focus {
  border-color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}

.search-btn {
  padding: 8px 16px;
  background-color: #f0f0f0;
  border: 1px solid #d9d9d9;
  border-left: none;
  border-radius: 0 4px 4px 0;
  cursor: pointer;
  font-size: 16px;
}

.actions {
  display: flex;
  gap: 8px;
}

.reset-btn,
.add-btn {
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  cursor: pointer;
  font-size: 16px;
  background-color: #f5f5f5;
}

.reset-btn:hover,
.add-btn:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.rules-list {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}

.rule-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
}

.rule-item:last-child {
  border-bottom: none;
}

.rule-info {
  flex: 1;
}

.rule-name {
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.rule-pattern {
  font-size: 13px;
  color: #666;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

.rule-actions {
  display: flex;
  gap: 8px;
}

.edit-btn,
.delete-btn {
  background: none;
  border: none;
  font-size: 16px;
  cursor: pointer;
  padding: 4px;
}

.edit-btn:hover {
  color: #1890ff;
}

.delete-btn:hover {
  color: #ff4d4f;
}

.empty-state {
  text-align: center;
  padding: 40px;
  color: #999;
}

/* 弹窗样式 */
.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog {
  background: white;
  border-radius: 8px;
  width: 600px;
  max-width: 90vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.dialog-header h3 {
  margin: 0;
  font-size: 16px;
  color: #333;
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: #999;
  padding: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  color: #333;
}

.dialog-body {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
}

.form-item {
  margin-bottom: 16px;
}

.form-item label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  color: #333;
}

.form-item input,
.form-item select {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  font-size: 14px;
}

.form-item input:focus,
.form-item select:focus {
  border-color: #1890ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
  outline: none;
}

.hint {
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 13px;
  margin-bottom: 8px;
}

.hint.warning {
  background-color: #fff7e6;
  border: 1px solid #ffd591;
  color: #d46b08;
  cursor: pointer;
}

.advanced-options {
  background-color: #fafafa;
  padding: 16px;
  border-radius: 4px;
}

.radio-group {
  display: flex;
  gap: 16px;
}

.radio-label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.help-text {
  margin-top: 4px;
  font-size: 12px;
  color: #999;
  margin-bottom: 0;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px;
  border-top: 1px solid #f0f0f0;
}

.cancel-btn,
.save-btn {
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.cancel-btn {
  background-color: #fff;
  border: 1px solid #d9d9d9;
  color: #333;
}

.cancel-btn:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.save-btn {
  background-color: #1890ff;
  border: none;
  color: white;
}

.save-btn:hover {
  background-color: #40a9ff;
}
</style>