<template>
  <div class="inventory-page">
    <div class="section-header">
      <h3>库存管理</h3>
      <div>
        <button @click="showAddDialog = true" class="btn-primary">添加物品</button>
        <button @click="showLogDialog = true" class="btn" style="margin-left: 10px;">库存日志</button>
      </div>
    </div>

    <!-- 低库存预警 -->
    <div v-if="alerts.length > 0" class="alert-box">
      <h4>⚠️ 库存预警</h4>
      <div class="alert-list">
        <span v-for="item in alerts" :key="item.id" class="alert-item">
          {{ item.item_name }}: {{ item.quantity }}{{ item.unit }} (最低: {{ item.min_stock }}{{ item.unit }})
        </span>
      </div>
    </div>

    <!-- 筛选 -->
    <div class="filter-bar">
      <label>
        <input type="checkbox" v-model="filters.low_stock" @change="fetchInventory" />
        仅显示低库存
      </label>
      <input v-model="filters.keyword" placeholder="搜索物品" @input="fetchInventory" />
    </div>

    <!-- 库存列表 -->
    <div class="inventory-table">
      <table>
        <thead>
          <tr>
            <th>物品名称</th>
            <th>分类</th>
            <th>库存量</th>
            <th>单位</th>
            <th>成本</th>
            <th>最低库存</th>
            <th>位置</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in inventory" :key="item.id" :class="{ warning: item.quantity <= item.min_stock }">
            <td>{{ item.item_name }}</td>
            <td>{{ item.category_name || '-' }}</td>
            <td>
              <span :class="['qty', { low: item.quantity <= item.min_stock }]">
                {{ item.quantity }}
              </span>
            </td>
            <td>{{ item.unit }}</td>
            <td>¥{{ item.cost }}</td>
            <td>{{ item.min_stock }}</td>
            <td>{{ item.location || '-' }}</td>
            <td>
              <button @click="showInDialog(item)" class="btn-link">入库</button>
              <button @click="showOutDialog(item)" class="btn-link">出库</button>
              <button @click="editItem(item)" class="btn-link">编辑</button>
              <button @click="deleteItem(item.id)" class="btn-link btn-danger">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 入库对话框 -->
    <div v-if="showInDialogFlag" class="dialog-overlay" @click="showInDialogFlag = false">
      <div class="dialog" @click.stop>
        <h3>入库</h3>
        <form @submit.prevent="submitIn">
          <p>物品: {{ currentItem?.item_name }}</p>
          <div class="form-group">
            <label>入库数量</label>
            <input v-model.number="ioForm.quantity" type="number" min="1" required />
          </div>
          <div class="form-group">
            <label>备注</label>
            <input v-model="ioForm.remark" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showInDialogFlag = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">确认入库</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 出库对话框 -->
    <div v-if="showOutDialogFlag" class="dialog-overlay" @click="showOutDialogFlag = false">
      <div class="dialog" @click.stop>
        <h3>出库</h3>
        <form @submit.prevent="submitOut">
          <p>物品: {{ currentItem?.item_name }} (当前库存: {{ currentItem?.quantity }})</p>
          <div class="form-group">
            <label>出库数量</label>
            <input v-model.number="ioForm.quantity" type="number" min="1" :max="currentItem?.quantity" required />
          </div>
          <div class="form-group">
            <label>备注</label>
            <input v-model="ioForm.remark" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showOutDialogFlag = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">确认出库</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 添加/编辑对话框 -->
    <div v-if="showAddDialog || showEditDialog" class="dialog-overlay" @click="closeDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showEditDialog ? '编辑物品' : '添加物品' }}</h3>
        <form @submit.prevent="submitItem">
          <div class="form-group">
            <label>物品名称</label>
            <input v-model="itemForm.item_name" required />
          </div>
          <div class="form-group">
            <label>分类</label>
            <select v-model="itemForm.category_id">
              <option value="">无</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>数量</label>
              <input v-model.number="itemForm.quantity" type="number" />
            </div>
            <div class="form-group">
              <label>单位</label>
              <input v-model="itemForm.unit" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>成本</label>
              <input v-model.number="itemForm.cost" type="number" step="0.01" />
            </div>
            <div class="form-group">
              <label>最低库存</label>
              <input v-model.number="itemForm.min_stock" type="number" />
            </div>
          </div>
          <div class="form-group">
            <label>存放位置</label>
            <input v-model="itemForm.location" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="closeDialog" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 日志对话框 -->
    <div v-if="showLogDialog" class="dialog-overlay" @click="showLogDialog = false">
      <div class="dialog dialog-lg" @click.stop>
        <h3>库存日志</h3>
        <div class="log-list">
          <div v-for="log in logs" :key="log.id" class="log-item">
            <span class="log-type" :class="log.type">{{ getTypeText(log.type) }}</span>
            <span class="log-name">{{ log.item_name }}</span>
            <span class="log-qty">{{ log.quantity > 0 ? '+' : '' }}{{ log.quantity }}</span>
            <span class="log-time">{{ formatTime(log.created_at) }}</span>
            <span class="log-op">{{ log.operator_name }}</span>
          </div>
        </div>
        <div class="dialog-footer">
          <button @click="showLogDialog = false" class="btn">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'

const inventory = ref([])
const categories = ref([])
const alerts = ref([])
const logs = ref([])

const filters = reactive({ low_stock: false, keyword: '' })

const showAddDialog = ref(false)
const showEditDialog = ref(false)
const showInDialogFlag = ref(false)
const showOutDialogFlag = ref(false)
const showLogDialog = ref(false)

const currentItem = ref(null)

const itemForm = reactive({
  id: null, item_name: '', category_id: '', quantity: 0, unit: '个',
  cost: 0, min_stock: 0, location: ''
})

const ioForm = reactive({ quantity: 0, remark: '' })

const fetchInventory = async () => {
  try {
    inventory.value = await api.get('/inventory', { params: filters })
  } catch (error) {
    console.error('获取库存失败:', error)
  }
}

const fetchCategories = async () => {
  try {
    categories.value = await api.get('/dishes/categories', { params: { type: 'inventory' } })
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const fetchAlerts = async () => {
  try {
    alerts.value = await api.get('/inventory/alerts')
  } catch (error) {
    console.error('获取预警失败:', error)
  }
}

const fetchLogs = async () => {
  try {
    logs.value = await api.get('/inventory/logs')
  } catch (error) {
    console.error('获取日志失败:', error)
  }
}

const showInDialog = (item) => {
  currentItem.value = item
  ioForm.quantity = 0
  ioForm.remark = ''
  showInDialogFlag.value = true
}

const showOutDialog = (item) => {
  currentItem.value = item
  ioForm.quantity = 0
  ioForm.remark = ''
  showOutDialogFlag.value = true
}

const submitIn = async () => {
  try {
    await api.post('/inventory/in', {
      item_id: currentItem.value.id,
      quantity: ioForm.quantity,
      remark: ioForm.remark
    })
    showInDialogFlag.value = false
    fetchInventory()
    fetchAlerts()
  } catch (error) {
    console.error('入库失败:', error)
  }
}

const submitOut = async () => {
  try {
    await api.post('/inventory/out', {
      item_id: currentItem.value.id,
      quantity: ioForm.quantity,
      remark: ioForm.remark
    })
    showOutDialogFlag.value = false
    fetchInventory()
  } catch (error) {
    console.error('出库失败:', error)
  }
}

const editItem = (item) => {
  Object.assign(itemForm, item)
  showEditDialog.value = true
}

const submitItem = async () => {
  try {
    if (showEditDialog.value) {
      await api.put(`/inventory/${itemForm.id}`, itemForm)
    } else {
      await api.post('/inventory', itemForm)
    }
    closeDialog()
    fetchInventory()
  } catch (error) {
    console.error('保存失败:', error)
  }
}

const deleteItem = async (id) => {
  if (!confirm('确定删除?')) return
  try {
    await api.delete(`/inventory/${id}`)
    fetchInventory()
  } catch (error) {
    console.error('删除失败:', error)
  }
}

const getTypeText = (type) => {
  const texts = { in: '入库', out: '出库', adjust: '调整', check: '盘点' }
  return texts[type] || type
}

const formatTime = (time) => {
  return new Date(time).toLocaleString('zh-CN')
}

const closeDialog = () => {
  showAddDialog.value = false
  showEditDialog.value = false
  Object.assign(itemForm, {
    id: null, item_name: '', category_id: '', quantity: 0, unit: '个',
    cost: 0, min_stock: 0, location: ''
  })
}

onMounted(() => {
  fetchInventory()
  fetchCategories()
  fetchAlerts()
})
</script>

<style scoped>
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.alert-box {
  background: #fff3cd;
  padding: 15px;
  border-radius: 8px;
  margin-bottom: 20px;
}

.alert-box h4 {
  margin-bottom: 10px;
  color: #856404;
}

.alert-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.alert-item {
  background: white;
  padding: 5px 10px;
  border-radius: 4px;
  font-size: 12px;
  color: #856404;
}

.filter-bar {
  background: white;
  padding: 15px;
  border-radius: 8px;
  margin-bottom: 15px;
  display: flex;
  gap: 20px;
}

.filter-bar input[type="text"] {
  padding: 6px 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  width: 200px;
}

.inventory-table {
  background: white;
  border-radius: 8px;
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.warning {
  background: #fff3cd;
}

.qty.low {
  color: #e74c3c;
  font-weight: bold;
}

.btn-link {
  background: none;
  border: none;
  color: #3498db;
  cursor: pointer;
  margin-right: 8px;
}

.btn-danger { color: #e74c3c; }

.btn-primary {
  padding: 8px 16px;
  background: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog {
  background: white;
  padding: 20px;
  border-radius: 10px;
  width: 400px;
}

.dialog-lg { width: 700px; max-height: 80vh; overflow-y: auto; }

.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; color: #666; }
.form-group input, .form-group select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }

.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }

.dialog-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

.btn { padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }

.log-list { max-height: 400px; overflow-y: auto; }
.log-item { display: flex; gap: 15px; padding: 10px; border-bottom: 1px solid #eee; align-items: center; }
.log-type { padding: 2px 8px; border-radius: 4px; font-size: 12px; }
.log-type.in { background: #d4edda; color: #155724; }
.log-type.out { background: #f8d7da; color: #721c24; }
.log-type.adjust, .log-type.check { background: #cce5ff; color: #004085; }
.log-name { flex: 1; }
.log-qty { font-weight: bold; }
.log-time { color: #999; font-size: 12px; }
.log-op { color: #666; font-size: 12px; }
</style>
