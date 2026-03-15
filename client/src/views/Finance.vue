<template>
  <div class="finance-page">
    <!-- 统计卡片 -->
    <div class="stats-cards">
      <div class="stat-card income">
        <div class="stat-label">总收入</div>
        <div class="stat-value">¥{{ (stats.total_income || 0).toFixed(2) }}</div>
      </div>
      <div class="stat-card expense">
        <div class="stat-label">总支出</div>
        <div class="stat-value">¥{{ (stats.total_expense || 0).toFixed(2) }}</div>
      </div>
      <div class="stat-card profit">
        <div class="stat-label">净利润</div>
        <div class="stat-value">¥{{ ((stats.total_income || 0) - (stats.total_expense || 0)).toFixed(2) }}</div>
      </div>
    </div>

    <!-- 筛选 -->
    <div class="filter-bar">
      <input type="date" v-model="filters.start_date" />
      <span>至</span>
      <input type="date" v-model="filters.end_date" />
      <button @click="fetchStats" class="btn">查询</button>
      <button @click="showExpenseDialog = true" class="btn btn-primary">添加支出</button>
    </div>

    <!-- 交易记录 -->
    <div class="section">
      <h3>交易记录</h3>
      <table>
        <thead>
          <tr>
            <th>类型</th>
            <th>金额</th>
            <th>支付方式</th>
            <th>科目</th>
            <th>操作人</th>
            <th>时间</th>
            <th>备注</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in transactions" :key="t.id">
            <td><span :class="['type-tag', t.type]">{{ t.type === 'income' ? '收入' : '支出' }}</span></td>
            <td :class="t.type">¥{{ t.amount }}</td>
            <td>{{ getPaymentText(t.payment_method) }}</td>
            <td>{{ t.category || '-' }}</td>
            <td>{{ t.operator_name }}</td>
            <td>{{ formatTime(t.created_at) }}</td>
            <td>{{ t.remark || '-' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 添加支出对话框 -->
    <div v-if="showExpenseDialog" class="dialog-overlay" @click="showExpenseDialog = false">
      <div class="dialog" @click.stop>
        <h3>添加支出</h3>
        <form @submit.prevent="submitExpense">
          <div class="form-group">
            <label>金额</label>
            <input v-model.number="expenseForm.amount" type="number" step="0.01" required />
          </div>
          <div class="form-group">
            <label>科目</label>
            <select v-model="expenseForm.category">
              <option value="食材采购">食材采购</option>
              <option value="调料采购">调料采购</option>
              <option value="水电费">水电费</option>
              <option value="租金">租金</option>
              <option value="人工">人工</option>
              <option value="其他">其他</option>
            </select>
          </div>
          <div class="form-group">
            <label>备注</label>
            <input v-model="expenseForm.remark" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showExpenseDialog = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

const stats = ref({})
const transactions = ref([])
const showExpenseDialog = ref(false)

const filters = reactive({
  start_date: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
  end_date: new Date().toISOString().split('T')[0]
})

const expenseForm = reactive({ amount: '', category: '食材采购', remark: '' })

const fetchStats = async () => {
  try {
    stats.value = await api.get('/finance/stats', { params: filters })
  } catch (error) {
    console.error('获取统计失败:', error)
  }
}

const fetchTransactions = async () => {
  try {
    transactions.value = await api.get('/finance', { params: filters })
  } catch (error) {
    console.error('获取交易记录失败:', error)
  }
}

const getPaymentText = (method) => {
  const texts = { cash: '现金', wechat: '微信', alipay: '支付宝', card: '银行卡', member: '会员卡' }
  return texts[method] || method
}

const formatTime = (time) => {
  return new Date(time).toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  })
}

const submitExpense = async () => {
  try {
    await api.post('/finance/expense', {
      ...expenseForm,
      operator_id: authStore.user.id
    })
    showExpenseDialog.value = false
    Object.assign(expenseForm, { amount: '', category: '食材采购', remark: '' })
    fetchStats()
    fetchTransactions()
  } catch (error) {
    console.error('添加支出失败:', error)
  }
}

onMounted(() => {
  fetchStats()
  fetchTransactions()
})
</script>

<style scoped>
.stats-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 20px; }
.stat-card { background: white; padding: 20px; border-radius: 10px; text-align: center; }
.stat-label { color: #666; margin-bottom: 10px; }
.stat-value { font-size: 28px; font-weight: bold; }
.stat-card.income .stat-value { color: #27ae60; }
.stat-card.expense .stat-value { color: #e74c3c; }
.stat-card.profit .stat-value { color: #3498db; }

.filter-bar { background: white; padding: 15px; border-radius: 8px; margin-bottom: 20px; display: flex; gap: 10px; align-items: center; }
.filter-bar input[type="date"] { padding: 6px 10px; border: 1px solid #ddd; border-radius: 4px; }

.section { background: white; border-radius: 10px; padding: 20px; }
.section h3 { margin-bottom: 15px; }

table { width: 100%; border-collapse: collapse; }
th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
.type-tag { padding: 4px 8px; border-radius: 4px; font-size: 12px; }
.type-tag.income { background: #d4edda; color: #155724; }
.type-tag.expense { background: #f8d7da; color: #721c24; }
td.income { color: #27ae60; font-weight: bold; }
td.expense { color: #e74c3c; font-weight: bold; }

.btn { padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }
.btn-primary { background: #3498db; color: white; border: none; }

.dialog-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.dialog { background: white; padding: 20px; border-radius: 10px; width: 400px; }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; color: #666; }
.form-group input, .form-group select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.dialog-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
</style>
