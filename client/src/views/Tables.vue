<template>
  <div class="tables-page">
    <div class="section-header">
      <h3>桌台管理</h3>
      <button @click="showAddDialog = true" class="btn-primary">添加桌台</button>
    </div>

    <div class="tables-stats">
      <div class="stat-item">
        <span class="stat-label">空闲</span>
        <span class="stat-value free">{{ tables.filter(t => t.status === 'free').length }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">占用</span>
        <span class="stat-value occupied">{{ tables.filter(t => t.status === 'occupied').length }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">预订</span>
        <span class="stat-value reserved">{{ tables.filter(t => t.status === 'reserved').length }}</span>
      </div>
    </div>

    <div class="tables-grid">
      <div
        v-for="table in tables"
        :key="table.id"
        :class="['table-card', table.status]"
      >
        <div class="table-icon">🪑</div>
        <div class="table-info">
          <h4>{{ table.name }}</h4>
          <p>{{ table.capacity }}人 · {{ table.area }}</p>
        </div>
        <div class="table-actions">
          <button @click="editTable(table)" class="btn-edit">编辑</button>
          <button
            @click="updateStatus(table)"
            :class="['btn-status', table.status]"
          >
            {{ getStatusBtnText(table.status) }}
          </button>
        </div>
      </div>
    </div>

    <!-- 添加/编辑对话框 -->
    <div v-if="showAddDialog || showEditDialog" class="dialog-overlay" @click="closeDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showEditDialog ? '编辑桌台' : '添加桌台' }}</h3>
        <form @submit.prevent="submitTable">
          <div class="form-group">
            <label>桌台名称</label>
            <input v-model="tableForm.name" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>容纳人数</label>
              <input v-model.number="tableForm.capacity" type="number" required />
            </div>
            <div class="form-group">
              <label>区域</label>
              <select v-model="tableForm.area">
                <option value="大厅">大厅</option>
                <option value="包间">包间</option>
              </select>
            </div>
          </div>
          <div class="dialog-footer">
            <button type="button" @click="closeDialog" class="btn">取消</button>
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

const tables = ref([])
const showAddDialog = ref(false)
const showEditDialog = ref(false)

const tableForm = reactive({
  id: null,
  name: '',
  capacity: 4,
  area: '大厅'
})

const fetchTables = async () => {
  try {
    tables.value = await api.get('/tables')
  } catch (error) {
    console.error('获取桌台失败:', error)
  }
}

const getStatusBtnText = (status) => {
  if (status === 'free') return '开台'
  if (status === 'occupied') return '清台'
  return '预订'
}

const updateStatus = async (table) => {
  try {
    const newStatus = table.status === 'free' ? 'occupied' : 'free'
    await api.patch(`/tables/${table.id}/status`, { status: newStatus })
    fetchTables()
  } catch (error) {
    console.error('更新状态失败:', error)
  }
}

const editTable = (table) => {
  Object.assign(tableForm, {
    id: table.id,
    name: table.name,
    capacity: table.capacity,
    area: table.area
  })
  showEditDialog.value = true
}

const submitTable = async () => {
  try {
    if (showEditDialog.value) {
      await api.put(`/tables/${tableForm.id}`, tableForm)
    } else {
      await api.post('/tables', tableForm)
    }
    closeDialog()
    fetchTables()
  } catch (error) {
    console.error('保存桌台失败:', error)
  }
}

const closeDialog = () => {
  showAddDialog.value = false
  showEditDialog.value = false
  Object.assign(tableForm, { id: null, name: '', capacity: 4, area: '大厅' })
}

onMounted(() => {
  fetchTables()
})
</script>

<style scoped>
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.tables-stats {
  display: flex;
  gap: 30px;
  margin-bottom: 20px;
  background: white;
  padding: 20px;
  border-radius: 10px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stat-label {
  color: #666;
}

.stat-value {
  font-size: 24px;
  font-weight: bold;
}

.stat-value.free { color: #27ae60; }
.stat-value.occupied { color: #e74c3c; }
.stat-value.reserved { color: #f39c12; }

.tables-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 15px;
}

.table-card {
  background: white;
  border-radius: 10px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.table-icon {
  font-size: 40px;
}

.table-card.occupied .table-icon {
  opacity: 0.5;
}

.table-info h4 {
  margin-bottom: 5px;
}

.table-info p {
  color: #999;
  font-size: 12px;
}

.table-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.btn-edit {
  padding: 6px 12px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
}

.btn-status {
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

.btn-status.free {
  background: #27ae60;
  color: white;
}

.btn-status.occupied {
  background: #95a5a6;
  color: white;
}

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

.form-group {
  margin-bottom: 15px;
}

.form-group label {
  display: block;
  margin-bottom: 5px;
  color: #666;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.btn {
  padding: 8px 16px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
}
</style>
