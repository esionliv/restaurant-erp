<template>
  <div class="dishes-page">
    <!-- 分类管理 -->
    <div class="section">
      <h3>分类管理</h3>
      <div class="category-bar">
        <div v-for="cat in categories" :key="cat.id" class="category-item">
          <span>{{ cat.name }}</span>
          <button @click="deleteCategory(cat.id)" class="btn-delete">×</button>
        </div>
        <div class="add-category">
          <input v-model="newCategory" placeholder="新分类名" @keyup.enter="addCategory" />
          <button @click="addCategory" class="btn-add">+</button>
        </div>
      </div>
    </div>

    <!-- 菜品列表 -->
    <div class="section">
      <div class="section-header">
        <h3>菜品列表</h3>
        <button @click="showAddDialog = true" class="btn-primary">添加菜品</button>
      </div>

      <div class="filter-bar">
        <select v-model="filters.category_id">
          <option value="">全部分类</option>
          <option v-for="cat in categories" :key="cat.id" :value="cat.id">
            {{ cat.name }}
          </option>
        </select>
        <input v-model="filters.keyword" placeholder="搜索菜品" @input="fetchDishes" />
      </div>

      <div class="dishes-table">
        <table>
          <thead>
            <tr>
              <th>菜品名称</th>
              <th>分类</th>
              <th>价格</th>
              <th>成本</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="dish in dishes" :key="dish.id">
              <td>{{ dish.name }}</td>
              <td>{{ dish.category_name }}</td>
              <td>¥{{ dish.price }}</td>
              <td>¥{{ dish.cost }}</td>
              <td>
                <span :class="['status-tag', dish.status === 1 ? 'on' : 'off']">
                  {{ dish.status === 1 ? '在售' : '售罄' }}
                </span>
              </td>
              <td>
                <button @click="editDish(dish)" class="btn-link">编辑</button>
                <button
                  @click="toggleStatus(dish)"
                  class="btn-link"
                >
                  {{ dish.status === 1 ? '售罄' : '上架' }}
                </button>
                <button @click="deleteDish(dish.id)" class="btn-link btn-danger">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 添加/编辑菜品对话框 -->
    <div v-if="showAddDialog || showEditDialog" class="dialog-overlay" @click="closeDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showEditDialog ? '编辑菜品' : '添加菜品' }}</h3>
        <form @submit.prevent="submitDish">
          <div class="form-group">
            <label>分类</label>
            <select v-model="dishForm.category_id" required>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>菜品名称</label>
            <input v-model="dishForm.name" required />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>价格</label>
              <input v-model.number="dishForm.price" type="number" step="0.01" required />
            </div>
            <div class="form-group">
              <label>成本</label>
              <input v-model.number="dishForm.cost" type="number" step="0.01" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>单位</label>
              <input v-model="dishForm.unit" />
            </div>
            <div class="form-group">
              <label>制作时间(分钟)</label>
              <input v-model.number="dishForm.cooking_time" type="number" />
            </div>
          </div>
          <div class="form-group">
            <label>描述</label>
            <textarea v-model="dishForm.description" rows="2"></textarea>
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

const categories = ref([])
const dishes = ref([])
const newCategory = ref('')
const showAddDialog = ref(false)
const showEditDialog = ref(false)

const filters = reactive({
  category_id: '',
  keyword: ''
})

const dishForm = reactive({
  id: null,
  category_id: '',
  name: '',
  price: '',
  cost: '',
  unit: '份',
  cooking_time: 15,
  description: ''
})

const fetchCategories = async () => {
  try {
    categories.value = await api.get('/dishes/categories', { params: { type: 'dish' } })
  } catch (error) {
    console.error('获取分类失败:', error)
  }
}

const fetchDishes = async () => {
  try {
    dishes.value = await api.get('/dishes', { params: filters })
  } catch (error) {
    console.error('获取菜品失败:', error)
  }
}

const addCategory = async () => {
  if (!newCategory.value) return
  try {
    await api.post('/dishes/categories', { name: newCategory.value, type: 'dish' })
    newCategory.value = ''
    fetchCategories()
  } catch (error) {
    console.error('添加分类失败:', error)
  }
}

const deleteCategory = async (id) => {
  if (!confirm('确定删除该分类?')) return
  try {
    await api.delete(`/dishes/categories/${id}`)
    fetchCategories()
  } catch (error) {
    console.error('删除分类失败:', error)
    alert(error.response?.data?.message || '删除失败')
  }
}

const editDish = (dish) => {
  Object.assign(dishForm, {
    id: dish.id,
    category_id: dish.category_id,
    name: dish.name,
    price: dish.price,
    cost: dish.cost,
    unit: dish.unit,
    cooking_time: dish.cooking_time,
    description: dish.description
  })
  showEditDialog.value = true
}

const submitDish = async () => {
  try {
    if (showEditDialog.value) {
      await api.put(`/dishes/${dishForm.id}`, dishForm)
    } else {
      await api.post('/dishes', dishForm)
    }
    closeDialog()
    fetchDishes()
  } catch (error) {
    console.error('保存菜品失败:', error)
  }
}

const toggleStatus = async (dish) => {
  try {
    await api.patch(`/dishes/${dish.id}/status`, { status: dish.status === 1 ? 0 : 1 })
    fetchDishes()
  } catch (error) {
    console.error('更新状态失败:', error)
  }
}

const deleteDish = async (id) => {
  if (!confirm('确定删除该菜品?')) return
  try {
    await api.delete(`/dishes/${id}`)
    fetchDishes()
  } catch (error) {
    console.error('删除菜品失败:', error)
  }
}

const closeDialog = () => {
  showAddDialog.value = false
  showEditDialog.value = false
  Object.assign(dishForm, {
    id: null, category_id: '', name: '', price: '', cost: '',
    unit: '份', cooking_time: 15, description: ''
  })
}

onMounted(() => {
  fetchCategories()
  fetchDishes()
})
</script>

<style scoped>
.dishes-page .section {
  background: white;
  border-radius: 10px;
  padding: 20px;
  margin-bottom: 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.category-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 20px;
}

.btn-delete {
  background: none;
  border: none;
  color: #999;
  cursor: pointer;
  font-size: 16px;
}

.add-category {
  display: flex;
  gap: 5px;
}

.add-category input {
  padding: 6px 10px;
  border: 1px solid #ddd;
  border-radius: 20px;
  width: 100px;
}

.btn-add {
  padding: 6px 12px;
  background: #3498db;
  color: white;
  border: none;
  border-radius: 50%;
  cursor: pointer;
}

.filter-bar {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.filter-bar select,
.filter-bar input {
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.dishes-table table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid #eee;
}

.status-tag {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.status-tag.on { background: #d4edda; color: #155724; }
.status-tag.off { background: #f8d7da; color: #721c24; }

.btn-link {
  background: none;
  border: none;
  color: #3498db;
  cursor: pointer;
  margin-right: 10px;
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
  width: 500px;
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
.form-group select,
.form-group textarea {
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
