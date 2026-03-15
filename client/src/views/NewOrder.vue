<template>
  <div class="new-order">
    <!-- 左侧: 桌台选择 -->
    <div class="section section-left">
      <h3>选择桌台</h3>
      <div class="tables-grid">
        <div
          v-for="table in tables"
          :key="table.id"
          :class="['table-card', table.status, { selected: selectedTable?.id === table.id }]"
          @click="selectTable(table)"
        >
          <div class="table-name">{{ table.name }}</div>
          <div class="table-info">{{ table.capacity }}人 · {{ getAreaText(table.area) }}</div>
        </div>
      </div>
    </div>

    <!-- 中间: 菜品选择 -->
    <div class="section section-center">
      <div class="category-tabs">
        <button
          v-for="cat in categories"
          :key="cat.id"
          :class="['tab', { active: selectedCategory === cat.id }]"
          @click="selectedCategory = cat.id"
        >
          {{ cat.name }}
        </button>
      </div>
      <div class="dishes-grid">
        <div
          v-for="dish in filteredDishes"
          :key="dish.id"
          :class="['dish-card', { disabled: dish.status !== 1 }]"
          @click="addDish(dish)"
        >
          <div class="dish-name">{{ dish.name }}</div>
          <div class="dish-price">¥{{ dish.price }}</div>
        </div>
      </div>
    </div>

    <!-- 右侧: 订单详情 -->
    <div class="section section-right">
      <h3>订单详情</h3>
      <div class="order-info" v-if="selectedTable">
        <p>桌台: <strong>{{ selectedTable.name }}</strong></p>
        <div class="form-group">
          <label>用餐人数:</label>
          <input type="number" v-model="peopleCount" min="1" :max="selectedTable.capacity" />
        </div>
        <div class="form-group">
          <label>备注:</label>
          <textarea v-model="remark" rows="2"></textarea>
        </div>
      </div>

      <div class="order-items">
        <div v-for="(item, index) in orderItems" :key="index" class="order-item">
          <div class="item-info">
            <span class="item-name">{{ item.name }}</span>
            <span class="item-price">¥{{ item.price }}</span>
          </div>
          <div class="item-actions">
            <button @click="decreaseItem(index)">-</button>
            <span>{{ item.quantity }}</span>
            <button @click="increaseItem(index)">+</button>
            <span class="item-subtotal">¥{{ item.price * item.quantity }}</span>
          </div>
        </div>
      </div>

      <div class="order-footer">
        <div class="total">
          <span>合计:</span>
          <span class="total-price">¥{{ total }}</span>
        </div>
        <button
          @click="submitOrder"
          class="btn-submit"
          :disabled="!canSubmit"
        >
          确认下单
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../api'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const tables = ref([])
const categories = ref([])
const dishes = ref([])
const selectedTable = ref(null)
const selectedCategory = ref(null)
const peopleCount = ref(1)
const remark = ref('')
const orderItems = ref([])

const filteredDishes = computed(() => {
  if (!selectedCategory.value) return dishes.value
  return dishes.value.filter(d => d.category_id === selectedCategory.value)
})

const total = computed(() => {
  return orderItems.value.reduce((sum, item) => sum + item.price * item.quantity, 0)
})

const canSubmit = computed(() => {
  return selectedTable.value && orderItems.value.length > 0
})

const getAreaText = (area) => {
  return area === '大厅' ? '大厅' : '包间'
}

const fetchTables = async () => {
  try {
    tables.value = await api.get('/tables')
  } catch (error) {
    console.error('获取桌台失败:', error)
  }
}

const fetchCategories = async () => {
  try {
    categories.value = await api.get('/dishes/categories', { params: { type: 'dish' } })
    if (categories.value.length > 0) {
      selectedCategory.value = categories.value[0].id
    }
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const fetchDishes = async () => {
  try {
    dishes.value = await api.get('/dishes', { params: { status: 1 } })
  } catch (error) {
    console.error('获取菜品失败:', error)
  }
}

const selectTable = (table) => {
  if (table.status === 'occupied') return
  selectedTable.value = table
  peopleCount.value = 1
}

const addDish = (dish) => {
  if (dish.status !== 1) return

  const existing = orderItems.value.find(item => item.dish_id === dish.id)
  if (existing) {
    existing.quantity++
  } else {
    orderItems.value.push({
      dish_id: dish.id,
      name: dish.name,
      price: dish.price,
      quantity: 1
    })
  }
}

const increaseItem = (index) => {
  orderItems.value[index].quantity++
}

const decreaseItem = (index) => {
  if (orderItems.value[index].quantity > 1) {
    orderItems.value[index].quantity--
  } else {
    orderItems.value.splice(index, 1)
  }
}

const submitOrder = async () => {
  if (!canSubmit.value) return

  try {
    const items = orderItems.value.map(item => ({
      dish_id: item.dish_id,
      quantity: item.quantity,
      remark: ''
    }))

    await api.post('/orders', {
      table_id: selectedTable.value.id,
      user_id: authStore.user.id,
      people_count: peopleCount.value,
      remark: remark.value,
      items
    })

    router.push('/orders')
  } catch (error) {
    console.error('创建订单失败:', error)
    alert(error.response?.data?.message || '创建订单失败')
  }
}

onMounted(() => {
  fetchTables()
  fetchCategories()
  fetchDishes()
})
</script>

<style scoped>
.new-order {
  display: grid;
  grid-template-columns: 200px 1fr 350px;
  gap: 20px;
  height: calc(100vh - 140px);
}

.section {
  background: white;
  border-radius: 10px;
  padding: 15px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.section h3 {
  margin-bottom: 15px;
  color: #333;
}

.section-left {
  overflow-y: auto;
}

.tables-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.table-card {
  padding: 12px;
  border: 2px solid #eee;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
}

.table-card.free:hover {
  border-color: #27ae60;
}

.table-card.occupied {
  background: #f8f9fa;
  cursor: not-allowed;
  opacity: 0.6;
}

.table-card.selected {
  border-color: #3498db;
  background: #ebf5ff;
}

.table-name {
  font-weight: bold;
  color: #333;
}

.table-info {
  font-size: 12px;
  color: #999;
}

.section-center {
  display: flex;
  flex-direction: column;
}

.category-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 15px;
  flex-wrap: wrap;
}

.tab {
  padding: 6px 12px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
}

.tab.active {
  background: #3498db;
  color: white;
  border-color: #3498db;
}

.dishes-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  overflow-y: auto;
  flex: 1;
}

.dish-card {
  padding: 15px;
  border: 1px solid #eee;
  border-radius: 8px;
  text-align: center;
  cursor: pointer;
  transition: all 0.3s;
}

.dish-card:hover {
  border-color: #3498db;
  background: #f8f9ff;
}

.dish-card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dish-name {
  font-weight: 500;
  color: #333;
  margin-bottom: 5px;
}

.dish-price {
  color: #e74c3c;
  font-weight: bold;
}

.section-right {
  display: flex;
  flex-direction: column;
}

.order-info {
  margin-bottom: 15px;
  padding-bottom: 15px;
  border-bottom: 1px solid #eee;
}

.order-info p {
  margin-bottom: 10px;
}

.form-group {
  margin-bottom: 10px;
}

.form-group label {
  display: block;
  margin-bottom: 5px;
  color: #666;
}

.form-group input,
.form-group textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.order-items {
  flex: 1;
  overflow-y: auto;
}

.order-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #eee;
}

.item-info {
  flex: 1;
}

.item-name {
  display: block;
  color: #333;
}

.item-price {
  font-size: 12px;
  color: #999;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.item-actions button {
  width: 24px;
  height: 24px;
  border: 1px solid #ddd;
  background: white;
  border-radius: 4px;
  cursor: pointer;
}

.item-subtotal {
  color: #e74c3c;
  font-weight: bold;
  margin-left: 10px;
  min-width: 50px;
  text-align: right;
}

.order-footer {
  border-top: 1px solid #eee;
  padding-top: 15px;
  margin-top: auto;
}

.total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.total-price {
  font-size: 24px;
  font-weight: bold;
  color: #e74c3c;
}

.btn-submit {
  width: 100%;
  padding: 12px;
  background: #27ae60;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
}

.btn-submit:disabled {
  background: #95a5a6;
  cursor: not-allowed;
}
</style>
