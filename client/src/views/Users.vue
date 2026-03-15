<template>
  <div class="users-page">
    <div class="section-header">
      <h3>员工管理</h3>
      <button @click="showAddDialog = true" class="btn-primary">添加员工</button>
    </div>

    <div class="filter-bar">
      <input v-model="filters.keyword" placeholder="搜索员工" @input="fetchUsers" />
    </div>

    <table>
      <thead>
        <tr>
          <th>用户名</th>
          <th>姓名</th>
          <th>角色</th>
          <th>手机号</th>
          <th>状态</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="u in users" :key="u.id">
          <td>{{ u.username }}</td>
          <td>{{ u.name }}</td>
          <td>{{ u.role_name }}</td>
          <td>{{ u.phone || '-' }}</td>
          <td><span :class="['status-tag', u.status === 1 ? 'on' : 'off']">{{ u.status === 1 ? '正常' : '禁用' }}</span></td>
          <td>
            <button @click="editUser(u)" class="btn-link">编辑</button>
            <button @click="toggleStatus(u)" class="btn-link">{{ u.status === 1 ? '禁用' : '启用' }}</button>
            <button @click="showResetPwd(u)" class="btn-link">重置密码</button>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- 添加/编辑对话框 -->
    <div v-if="showAddDialog || showEditDialog" class="dialog-overlay" @click="closeDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showEditDialog ? '编辑员工' : '添加员工' }}</h3>
        <form @submit.prevent="submitUser">
          <div class="form-group">
            <label>用户名</label>
            <input v-model="userForm.username" :disabled="showEditDialog" required />
          </div>
          <div v-if="!showEditDialog" class="form-group">
            <label>密码</label>
            <input v-model="userForm.password" type="password" required />
          </div>
          <div class="form-group">
            <label>姓名</label>
            <input v-model="userForm.name" required />
          </div>
          <div class="form-group">
            <label>角色</label>
            <select v-model="userForm.role_id" required>
              <option v-for="r in roles" :key="r.id" :value="r.id">{{ r.name }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>手机号</label>
            <input v-model="userForm.phone" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="closeDialog" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 重置密码对话框 -->
    <div v-if="showResetDialog" class="dialog-overlay" @click="showResetDialog = false">
      <div class="dialog" @click.stop>
        <h3>重置密码</h3>
        <p>为用户 {{ resetUser?.name }} 重置密码</p>
        <form @submit.prevent="resetPassword">
          <div class="form-group">
            <label>新密码</label>
            <input v-model="resetPwd" type="password" required />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showResetDialog = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">重置</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'

const users = ref([])
const roles = ref([])
const filters = reactive({ keyword: '' })

const showAddDialog = ref(false)
const showEditDialog = ref(false)
const showResetDialog = ref(false)
const resetUser = ref(null)
const resetPwd = ref('')

const userForm = reactive({
  id: null, username: '', password: '', name: '', role_id: '', phone: ''
})

const fetchUsers = async () => {
  users.value = await api.get('/users', { params: filters })
}

const fetchRoles = async () => {
  roles.value = await api.get('/users/meta/roles')
}

const editUser = (u) => {
  Object.assign(userForm, { id: u.id, username: u.username, name: u.name, role_id: u.role_id, phone: u.phone })
  showEditDialog.value = true
}

const submitUser = async () => {
  if (showEditDialog.value) {
    await api.put(`/users/${userForm.id}`, userForm)
  } else {
    await api.post('/users', userForm)
  }
  closeDialog()
  fetchUsers()
}

const toggleStatus = async (u) => {
  await api.put(`/users/${u.id}`, { status: u.status === 1 ? 0 : 1 })
  fetchUsers()
}

const showResetPwd = (u) => {
  resetUser.value = u
  resetPwd.value = ''
  showResetDialog.value = true
}

const resetPassword = async () => {
  await api.patch(`/users/${resetUser.value.id}/reset-password`, { password: resetPwd.value })
  showResetDialog.value = false
  alert('密码已重置为: ' + resetPwd.value)
}

const closeDialog = () => {
  showAddDialog.value = false
  showEditDialog.value = false
  Object.assign(userForm, { id: null, username: '', password: '', name: '', role_id: '', phone: '' })
}

onMounted(() => {
  fetchUsers()
  fetchRoles()
})
</script>

<style scoped>
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.filter-bar { background: white; padding: 15px; border-radius: 8px; margin-bottom: 15px; }
.filter-bar input { padding: 8px; border: 1px solid #ddd; border-radius: 4px; width: 200px; }
table { width: 100%; border-collapse: collapse; background: white; }
th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
.status-tag { padding: 4px 8px; border-radius: 4px; font-size: 12px; }
.status-tag.on { background: #d4edda; color: #155724; }
.status-tag.off { background: #f8d7da; color: #721c24; }
.btn-link { background: none; border: none; color: #3498db; cursor: pointer; margin-right: 8px; }
.btn-primary { padding: 8px 16px; background: #3498db; color: white; border: none; border-radius: 4px; cursor: pointer; }
.dialog-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.dialog { background: white; padding: 20px; border-radius: 10px; width: 400px; }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; color: #666; }
.form-group input, .form-group select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.dialog-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.btn { padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }
</style>
