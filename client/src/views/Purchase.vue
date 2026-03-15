<template>
  <div class="purchase-page">
    <div class="tabs">
      <button :class="['tab', { active: activeTab === 'suppliers' }]" @click="activeTab = 'suppliers'">
        供应商管理
      </button>
      <button :class="['tab', { active: activeTab === 'orders' }]" @click="activeTab = 'orders'">
        采购订单
      </button>
    </div>

    <!-- 供应商管理 -->
    <div v-if="activeTab === 'suppliers'" class="section">
      <div class="section-header">
        <h3>供应商列表</h3>
        <button @click="showSupplierDialog = true" class="btn-primary">添加供应商</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>名称</th>
            <th>联系人</th>
            <th>电话</th>
            <th>地址</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in suppliers" :key="s.id">
            <td>{{ s.name }}</td>
            <td>{{ s.contact || '-' }}</td>
            <td>{{ s.phone || '-' }}</td>
            <td>{{ s.address || '-' }}</td>
            <td>
              <button @click="editSupplier(s)" class="btn-link">编辑</button>
              <button @click="deleteSupplier(s.id)" class="btn-link btn-danger">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 采购订单 -->
    <div v-if="activeTab === 'orders'" class="section">
      <div class="section-header">
        <h3>采购订单列表</h3>
        <button @click="showOrderDialog = true" class="btn-primary">新建采购</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>单号</th>
            <th>供应商</th>
            <th>金额</th>
            <th>状态</th>
            <th>日期</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in orders" :key="o.id">
            <td>{{ o.order_no }}</td>
            <td>{{ o.supplier_name }}</td>
            <td>¥{{ o.total }}</td>
            <td><span :class="['status', o.status]">{{ getStatusText(o.status) }}</span></td>
            <td>{{ formatTime(o.created_at) }}</td>
            <td>
              <button v-if="o.status === 'pending'" @click="confirmOrder(o.id)" class="btn-link">确认</button>
              <button v-if="o.status === 'confirmed'" @click="receiveOrder(o.id)" class="btn-link btn-primary">入库</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 供应商对话框 -->
    <div v-if="showSupplierDialog || showSupplierEditDialog" class="dialog-overlay" @click="closeSupplierDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showSupplierEditDialog ? '编辑供应商' : '添加供应商' }}</h3>
        <form @submit.prevent="submitSupplier">
          <div class="form-group">
            <label>名称</label>
            <input v-model="supplierForm.name" required />
          </div>
          <div class="form-group">
            <label>联系人</label>
            <input v-model="supplierForm.contact" />
          </div>
          <div class="form-group">
            <label>电话</label>
            <input v-model="supplierForm.phone" />
          </div>
          <div class="form-group">
            <label>地址</label>
            <input v-model="supplierForm.address" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="closeSupplierDialog" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 采购订单对话框 -->
    <div v-if="showOrderDialog" class="dialog-overlay" @click="showOrderDialog = false">
      <div class="dialog dialog-lg" @click.stop>
        <h3>新建采购订单</h3>
        <form @submit.prevent="submitOrder">
          <div class="form-group">
            <label>供应商</label>
            <select v-model="orderForm.supplier_id" required>
              <option value="">选择供应商</option>
              <option v-for="s in suppliers" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>备注</label>
            <input v-model="orderForm.remark" />
          </div>
          <div class="form-group">
            <label>采购物品</label>
            <div class="order-items">
              <div v-for="(item, idx) in orderForm.items" :key="idx" class="order-item-row">
                <select v-model="item.item_id">
                  <option value="">选择物品</option>
                  <option v-for="inv in inventory" :key="inv.id" :value="inv.id">{{ inv.item_name }}</option>
                </select>
                <input v-model.number="item.quantity" type="number" placeholder="数量" />
                <input v-model.number="item.price" type="number" step="0.01" placeholder="单价" />
                <button type="button" @click="removeOrderItem(idx)" class="btn-delete">×</button>
              </div>
              <button type="button" @click="addOrderItem" class="btn">+ 添加物品</button>
            </div>
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showOrderDialog = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">创建订单</button>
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
const activeTab = ref('suppliers')
const suppliers = ref([])
const orders = ref([])
const inventory = ref([])

const showSupplierDialog = ref(false)
const showSupplierEditDialog = ref(false)
const showOrderDialog = ref(false)

const supplierForm = reactive({ id: null, name: '', contact: '', phone: '', address: '' })
const orderForm = reactive({ supplier_id: '', remark: '', items: [] })

const fetchSuppliers = async () => {
  suppliers.value = await api.get('/purchase/suppliers')
}

const fetchOrders = async () => {
  orders.value = await api.get('/purchase/orders')
}

const fetchInventory = async () => {
  inventory.value = await api.get('/inventory')
}

const getStatusText = (status) => {
  const texts = { pending: '待确认', confirmed: '已确认', received: '已入库', cancelled: '已取消' }
  return texts[status] || status
}

const formatTime = (time) => new Date(time).toLocaleDateString('zh-CN')

const editSupplier = (s) => {
  Object.assign(supplierForm, s)
  showSupplierEditDialog.value = true
}

const submitSupplier = async () => {
  if (showSupplierEditDialog.value) {
    await api.put(`/purchase/suppliers/${supplierForm.id}`, supplierForm)
  } else {
    await api.post('/purchase/suppliers', supplierForm)
  }
  closeSupplierDialog()
  fetchSuppliers()
}

const deleteSupplier = async (id) => {
  if (confirm('确定删除?')) {
    await api.delete(`/purchase/suppliers/${id}`)
    fetchSuppliers()
  }
}

const closeSupplierDialog = () => {
  showSupplierDialog.value = false
  showSupplierEditDialog.value = false
  Object.assign(supplierForm, { id: null, name: '', contact: '', phone: '', address: '' })
}

const addOrderItem = () => {
  orderForm.items.push({ item_id: '', quantity: 1, price: 0 })
}

const removeOrderItem = (idx) => {
  orderForm.items.splice(idx, 1)
}

const submitOrder = async () => {
  await api.post('/purchase/orders', {
    ...orderForm,
    user_id: authStore.user.id
  })
  showOrderDialog.value = false
  orderForm.supplier_id = ''
  orderForm.remark = ''
  orderForm.items = []
  fetchOrders()
}

const confirmOrder = async (id) => {
  await api.patch(`/purchase/orders/${id}/confirm`)
  fetchOrders()
}

const receiveOrder = async (id) => {
  await api.post(`/purchase/orders/${id}/receive`)
  fetchOrders()
}

onMounted(() => {
  fetchSuppliers()
  fetchOrders()
  fetchInventory()
})
</script>

<style scoped>
.tabs { display: flex; gap: 10px; margin-bottom: 20px; }
.tab { padding: 10px 20px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }
.tab.active { background: #3498db; color: white; border-color: #3498db; }
.section { background: white; border-radius: 10px; padding: 20px; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
.status { padding: 4px 8px; border-radius: 4px; font-size: 12px; }
.status.pending { background: #fff3cd; color: #856404; }
.status.confirmed { background: #cce5ff; color: #004085; }
.status.received { background: #d4edda; color: #155724; }
.btn-link { background: none; border: none; color: #3498db; cursor: pointer; margin-right: 8px; }
.btn-danger { color: #e74c3c; }
.btn-primary { padding: 8px 16px; background: #3498db; color: white; border: none; border-radius: 4px; cursor: pointer; }
.dialog-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.dialog { background: white; padding: 20px; border-radius: 10px; width: 400px; }
.dialog-lg { width: 600px; }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; color: #666; }
.form-group input, .form-group select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.dialog-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.btn { padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }
.order-items { display: flex; flex-direction: column; gap: 10px; }
.order-item-row { display: flex; gap: 10px; }
.order-item-row select, .order-item-row input { flex: 1; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.btn-delete { padding: 8px 12px; background: #e74c3c; color: white; border: none; border-radius: 4px; cursor: pointer; }
</style>
