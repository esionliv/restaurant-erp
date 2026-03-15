<template>
  <div class="kitchen-page">
    <div class="kitchen-header">
      <h2>后厨看板</h2>
      <div class="kitchen-stats">
        <span>待制作: {{ pendingCount }}</span>
        <span>制作中: {{ cookingCount }}</span>
      </div>
    </div>

    <div class="kitchen-grid">
      <div v-for="order in kitchenOrders" :key="order.id" class="kitchen-card">
        <div class="card-header">
          <span class="order-no">{{ order.order_no }}</span>
          <span class="table-name">{{ order.table_name }}</span>
          <span :class="['status', order.status]">{{ getStatusText(order.status) }}</span>
        </div>
        <div class="card-items">
          <div
            v-for="item in order.items"
            :key="item.id"
            :class="['item', item.status]"
          >
            <span class="item-name">{{ item.dish_name }}</span>
            <span class="item-qty">x{{ item.quantity }}</span>
          </div>
        </div>
        <div class="card-footer">
          <span class="order-time">{{ formatTime(order.created_at) }}</span>
          <div class="card-actions">
            <button
              v-if="order.status === 'pending'"
              @click="startCooking(order.id)"
              class="btn-start"
            >
              开始制作
            </button>
            <button
              v-if="order.status === 'cooking'"
              @click="finishCooking(order.id)"
              class="btn-finish"
            >
              制作完成
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="kitchenOrders.length === 0" class="empty-state">
      <p>暂无待制作订单</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import api from '../api'

const orders = ref([])

const kitchenOrders = computed(() => {
  return orders.value.filter(o => ['pending', 'cooking'].includes(o.status))
})

const pendingCount = computed(() => {
  return orders.value.filter(o => o.status === 'pending').length
})

const cookingCount = computed(() => {
  return orders.value.filter(o => o.status === 'cooking').length
})

const getStatusText = (status) => {
  return status === 'pending' ? '待制作' : '制作中'
}

const formatTime = (time) => {
  if (!time) return '-'
  const date = new Date(time)
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}

const fetchOrders = async () => {
  try {
    orders.value = await api.get('/orders', { params: { status: '' } })
  } catch (error) {
    console.error('获取订单失败:', error)
  }
}

const startCooking = async (id) => {
  try {
    await api.patch(`/orders/${id}/status`, { status: 'cooking' })
    fetchOrders()
  } catch (error) {
    console.error('开始制作失败:', error)
  }
}

const finishCooking = async (id) => {
  try {
    await api.patch(`/orders/${id}/status`, { status: 'served' })
    fetchOrders()
  } catch (error) {
    console.error('完成制作失败:', error)
  }
}

let timer = null
onMounted(() => {
  fetchOrders()
  timer = setInterval(fetchOrders, 10000) // 每10秒刷新
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.kitchen-page {
  height: calc(100vh - 140px);
}

.kitchen-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.kitchen-header h2 {
  color: #333;
}

.kitchen-stats {
  display: flex;
  gap: 20px;
  color: #666;
}

.kitchen-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 15px;
}

.kitchen-card {
  background: white;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 15px;
  background: #f8f9fa;
  border-bottom: 1px solid #eee;
}

.order-no {
  font-weight: bold;
  color: #333;
}

.table-name {
  color: #666;
}

.status {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.status.pending {
  background: #fff3cd;
  color: #856404;
}

.status.cooking {
  background: #cce5ff;
  color: #004085;
}

.card-items {
  padding: 15px;
}

.item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px dashed #eee;
}

.item:last-child {
  border-bottom: none;
}

.item.cooking {
  opacity: 0.6;
}

.item-name {
  color: #333;
}

.item-qty {
  font-weight: bold;
  color: #e74c3c;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 15px;
  background: #f8f9fa;
}

.order-time {
  color: #999;
  font-size: 12px;
}

.btn-start,
.btn-finish {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.btn-start {
  background: #3498db;
  color: white;
}

.btn-finish {
  background: #27ae60;
  color: white;
}

.empty-state {
  text-align: center;
  padding: 60px;
  color: #999;
}
</style>
