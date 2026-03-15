<template>
  <div class="orders-page">
    <!-- 筛选栏 -->
    <div class="filter-bar">
      <div class="filter-item">
        <label>状态:</label>
        <select v-model="filters.status">
          <option value="">全部</option>
          <option value="pending">待处理</option>
          <option value="cooking">制作中</option>
          <option value="served">已上菜</option>
          <option value="paid">已结账</option>
          <option value="cancelled">已取消</option>
        </select>
      </div>
      <div class="filter-item">
        <label>日期:</label>
        <input type="date" v-model="filters.date" />
      </div>
      <button @click="fetchOrders" class="btn">查询</button>
      <router-link to="/orders/new" class="btn btn-primary">新建订单</router-link>
    </div>

    <!-- 订单列表 -->
    <div class="orders-table">
      <table>
        <thead>
          <tr>
            <th>订单号</th>
            <th>桌台</th>
            <th>人数</th>
            <th>金额</th>
            <th>状态</th>
            <th>下单人</th>
            <th>时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td>{{ order.order_no }}</td>
            <td>{{ order.table_name || '-' }}</td>
            <td>{{ order.people_count }}人</td>
            <td>¥{{ order.actual_total || order.total }}</td>
            <td>
              <span :class="['status-tag', order.status]">
                {{ getStatusText(order.status) }}
              </span>
            </td>
            <td>{{ order.user_name }}</td>
            <td>{{ formatTime(order.created_at) }}</td>
            <td>
              <button @click="viewOrder(order)" class="btn-link">查看</button>
              <button
                v-if="order.status === 'pending'"
                @click="updateStatus(order.id, 'cooking')"
                class="btn-link"
              >开始制作</button>
              <button
                v-if="order.status === 'cooking'"
                @click="updateStatus(order.id, 'served')"
                class="btn-link"
              >上菜</button>
              <button
                v-if="order.status === 'served'"
                @click="showPayDialog(order)"
                class="btn-link btn-primary"
              >结账</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 结账对话框 -->
    <div v-if="payDialog.show" class="dialog-overlay" @click="payDialog.show = false">
      <div class="dialog" @click.stop>
        <h3>订单结账</h3>
        <div class="dialog-content">
          <p>订单号: {{ payDialog.order?.order_no }}</p>
          <p>金额: <strong>¥{{ payDialog.order?.total }}</strong></p>
          <div class="form-group">
            <label>折扣:</label>
            <input type="number" v-model="payDialog.discount" min="0" />
          </div>
          <div class="form-group">
            <label>支付方式:</label>
            <select v-model="payDialog.payment_method">
              <option value="cash">现金</option>
              <option value="wechat">微信</option>
              <option value="alipay">支付宝</option>
              <option value="card">银行卡</option>
            </select>
          </div>
          <p>实收: <strong>¥{{ (payDialog.order?.total - (payDialog.discount || 0)).toFixed(2) }}</strong></p>
        </div>
        <div class="dialog-footer">
          <button @click="payDialog.show = false" class="btn">取消</button>
          <button @click="confirmPay" class="btn btn-primary">确认结账</button>
        </div>
      </div>
    </div>

    <!-- 订单详情对话框 -->
    <div v-if="detailDialog.show" class="dialog-overlay" @click="detailDialog.show = false">
      <div class="dialog dialog-lg" @click.stop>
        <h3>订单详情</h3>
        <div class="dialog-content">
          <div class="order-info">
            <p><label>订单号:</label> {{ detailDialog.order?.order_no }}</p>
            <p><label>桌台:</label> {{ detailDialog.order?.table_name || '-' }}</p>
            <p><label>人数:</label> {{ detailDialog.order?.people_count }}</p>
            <p><label>状态:</label> {{ getStatusText(detailDialog.order?.status) }}</p>
            <p><label>时间:</label> {{ formatTime(detailDialog.order?.created_at) }}</p>
          </div>
          <h4>菜品明细</h4>
          <table class="items-table">
            <thead>
              <tr>
                <th>菜品</th>
                <th>数量</th>
                <th>单价</th>
                <th>小计</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in detailDialog.items" :key="item.id">
                <td>{{ item.dish_name }}</td>
                <td>{{ item.quantity }}</td>
                <td>¥{{ item.price }}</td>
                <td>¥{{ item.subtotal }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">合计</td>
                <td>¥{{ detailDialog.order?.total }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div class="dialog-footer">
          <button @click="detailDialog.show = false" class="btn">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'

const orders = ref([])
const filters = reactive({
  status: '',
  date: new Date().toISOString().split('T')[0]
})

const payDialog = reactive({
  show: false,
  order: null,
  discount: 0,
  payment_method: 'cash'
})

const detailDialog = reactive({
  show: false,
  order: null,
  items: []
})

const fetchOrders = async () => {
  try {
    orders.value = await api.get('/orders', { params: filters })
  } catch (error) {
    console.error('获取订单失败:', error)
  }
}

const getStatusText = (status) => {
  const texts = {
    pending: '待处理',
    cooking: '制作中',
    served: '已上菜',
    paid: '已结账',
    cancelled: '已取消'
  }
  return texts[status] || status
}

const formatTime = (time) => {
  if (!time) return '-'
  return new Date(time).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const viewOrder = async (order) => {
  try {
    const data = await api.get(`/orders/${order.id}`)
    detailDialog.order = data
    detailDialog.items = data.items || []
    detailDialog.show = true
  } catch (error) {
    console.error('获取订单详情失败:', error)
  }
}

const updateStatus = async (id, status) => {
  try {
    await api.patch(`/orders/${id}/status`, { status })
    fetchOrders()
  } catch (error) {
    console.error('更新状态失败:', error)
  }
}

const showPayDialog = (order) => {
  payDialog.order = order
  payDialog.discount = 0
  payDialog.payment_method = 'cash'
  payDialog.show = true
}

const confirmPay = async () => {
  try {
    await api.patch(`/orders/${payDialog.order.id}/status`, {
      status: 'paid',
      discount: payDialog.discount,
      payment_method: payDialog.payment_method
    })
    payDialog.show = false
    fetchOrders()
  } catch (error) {
    console.error('结账失败:', error)
  }
}

onMounted(() => {
  fetchOrders()
})
</script>

<style scoped>
.filter-bar {
  background: white;
  padding: 15px;
  border-radius: 10px;
  margin-bottom: 20px;
  display: flex;
  gap: 15px;
  align-items: center;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-item label {
  color: #666;
}

.filter-item select,
.filter-item input {
  padding: 6px 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.orders-table {
  background: white;
  border-radius: 10px;
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  padding: 12px 15px;
  text-align: left;
  border-bottom: 1px solid #eee;
}

th {
  background: #f8f9fa;
  font-weight: 600;
  color: #666;
}

.status-tag {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.status-tag.pending { background: #fff3cd; color: #856404; }
.status-tag.cooking { background: #cce5ff; color: #004085; }
.status-tag.served { background: #d4edda; color: #155724; }
.status-tag.paid { background: #d4edda; color: #155724; }
.status-tag.cancelled { background: #f8d7da; color: #721c24; }

.btn {
  padding: 6px 12px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
}

.btn-primary {
  background: #3498db;
  color: white;
  border: none;
}

.btn-link {
  background: none;
  border: none;
  color: #3498db;
  cursor: pointer;
  margin-right: 10px;
}

.btn-link.btn-primary {
  color: #27ae60;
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

.dialog-lg {
  width: 600px;
}

.dialog h3 {
  margin-bottom: 15px;
}

.dialog-content {
  margin-bottom: 20px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.form-group {
  margin: 15px 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-group input,
.form-group select {
  flex: 1;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.order-info {
  margin-bottom: 20px;
}

.order-info p {
  margin-bottom: 8px;
}

.order-info label {
  color: #666;
  margin-right: 10px;
}

.items-table {
  margin-top: 10px;
}

.items-table th,
.items-table td {
  padding: 8px;
}

.items-table tfoot td {
  font-weight: bold;
}
</style>
