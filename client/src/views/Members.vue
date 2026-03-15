<template>
  <div class="members-page">
    <!-- 统计 -->
    <div class="stats-cards">
      <div class="stat-card">
        <div class="stat-label">会员总数</div>
        <div class="stat-value">{{ memberStats.total_members || 0 }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">活跃会员</div>
        <div class="stat-value">{{ memberStats.active_members || 0 }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">储值总额</div>
        <div class="stat-value">¥{{ (memberStats.total_balance || 0).toFixed(2) }}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">积分总额</div>
        <div class="stat-value">{{ memberStats.total_points || 0 }}</div>
      </div>
    </div>

    <div class="section-header">
      <h3>会员列表</h3>
      <button @click="showAddDialog = true" class="btn-primary">添加会员</button>
    </div>

    <div class="filter-bar">
      <input v-model="filters.keyword" placeholder="搜索会员" @input="fetchMembers" />
    </div>

    <table>
      <thead>
        <tr>
          <th>姓名</th>
          <th>手机号</th>
          <th>等级</th>
          <th>积分</th>
          <th>余额</th>
          <th>状态</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="m in members" :key="m.id">
          <td>{{ m.name }}</td>
          <td>{{ m.phone }}</td>
          <td>Lv.{{ m.level }}</td>
          <td>{{ m.points }}</td>
          <td>¥{{ m.balance }}</td>
          <td><span :class="['status-tag', m.status === 1 ? 'on' : 'off']">{{ m.status === 1 ? '正常' : '禁用' }}</span></td>
          <td>
            <button @click="viewMember(m)" class="btn-link">详情</button>
            <button @click="showRecharge(m)" class="btn-link">充值</button>
            <button @click="editMember(m)" class="btn-link">编辑</button>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- 添加/编辑对话框 -->
    <div v-if="showAddDialog || showEditDialog" class="dialog-overlay" @click="closeDialog">
      <div class="dialog" @click.stop>
        <h3>{{ showEditDialog ? '编辑会员' : '添加会员' }}</h3>
        <form @submit.prevent="submitMember">
          <div class="form-group">
            <label>姓名</label>
            <input v-model="memberForm.name" required />
          </div>
          <div class="form-group">
            <label>手机号</label>
            <input v-model="memberForm.phone" required />
          </div>
          <div class="form-group">
            <label>性别</label>
            <select v-model="memberForm.gender">
              <option value="">请选择</option>
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
          <div class="dialog-footer">
            <button type="button" @click="closeDialog" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 充值对话框 -->
    <div v-if="showRechargeDialog" class="dialog-overlay" @click="showRechargeDialog = false">
      <div class="dialog" @click.stop>
        <h3>会员充值</h3>
        <p>会员: {{ currentMember?.name }} (当前余额: ¥{{ currentMember?.balance }})</p>
        <form @submit.prevent="submitRecharge">
          <div class="form-group">
            <label>充值金额</label>
            <input v-model.number="rechargeForm.amount" type="number" step="0.01" required />
          </div>
          <div class="form-group">
            <label>备注</label>
            <input v-model="rechargeForm.remark" />
          </div>
          <div class="dialog-footer">
            <button type="button" @click="showRechargeDialog = false" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">确认充值</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 详情对话框 -->
    <div v-if="showDetailDialog" class="dialog-overlay" @click="showDetailDialog = false">
      <div class="dialog dialog-lg" @click.stop>
        <h3>会员详情</h3>
        <div class="member-info">
          <p><label>姓名:</label> {{ currentMember?.name }}</p>
          <p><label>手机号:</label> {{ currentMember?.phone }}</p>
          <p><label>等级:</label> Lv.{{ currentMember?.level }}</p>
          <p><label>积分:</label> {{ currentMember?.points }}</p>
          <p><label>余额:</label> ¥{{ currentMember?.balance }}</p>
        </div>
        <h4>最近记录</h4>
        <div class="log-list">
          <div v-for="log in memberLogs" :key="log.id" class="log-item">
            <span class="log-type">{{ getLogTypeText(log.type) }}</span>
            <span class="log-amount">{{ log.amount > 0 ? '+' : '' }}{{ log.amount || '' }}{{ log.points ? `, ${log.points > 0 ? '+' : ''}${log.points}积分` : '' }}</span>
            <span class="log-time">{{ formatTime(log.created_at) }}</span>
            <span class="log-remark">{{ log.remark || '-' }}</span>
          </div>
        </div>
        <div class="dialog-footer">
          <button @click="showDetailDialog = false" class="btn">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'

const members = ref([])
const memberStats = ref({})
const memberLogs = ref([])
const filters = reactive({ keyword: '' })

const showAddDialog = ref(false)
const showEditDialog = ref(false)
const showRechargeDialog = ref(false)
const showDetailDialog = ref(false)
const currentMember = ref(null)

const memberForm = reactive({ id: null, name: '', phone: '', gender: '' })
const rechargeForm = reactive({ amount: '', remark: '' })

const fetchMembers = async () => {
  members.value = await api.get('/members', { params: filters })
}

const fetchStats = async () => {
  memberStats.value = await api.get('/members/stats')
}

const viewMember = async (m) => {
  currentMember.value = m
  const data = await api.get(`/members/${m.id}`)
  memberLogs.value = data.logs || []
  showDetailDialog.value = true
}

const editMember = (m) => {
  Object.assign(memberForm, { id: m.id, name: m.name, phone: m.phone, gender: m.gender })
  showEditDialog.value = true
}

const submitMember = async () => {
  if (showEditDialog.value) {
    await api.put(`/members/${memberForm.id}`, memberForm)
  } else {
    await api.post('/members', memberForm)
  }
  closeDialog()
  fetchMembers()
}

const showRecharge = (m) => {
  currentMember.value = m
  rechargeForm.amount = ''
  rechargeForm.remark = ''
  showRechargeDialog.value = true
}

const submitRecharge = async () => {
  await api.post(`/members/${currentMember.value.id}/recharge`, rechargeForm)
  showRechargeDialog.value = false
  fetchMembers()
  fetchStats()
}

const getLogTypeText = (type) => {
  const texts = { recharge: '充值', consume: '消费', gift: '赠送', adjust: '调整' }
  return texts[type] || type
}

const formatTime = (time) => new Date(time).toLocaleString('zh-CN')

const closeDialog = () => {
  showAddDialog.value = false
  showEditDialog.value = false
  Object.assign(memberForm, { id: null, name: '', phone: '', gender: '' })
}

onMounted(() => {
  fetchMembers()
  fetchStats()
})
</script>

<style scoped>
.stats-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 20px; }
.stat-card { background: white; padding: 20px; border-radius: 10px; text-align: center; }
.stat-label { color: #666; margin-bottom: 10px; }
.stat-value { font-size: 24px; font-weight: bold; }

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
.dialog-lg { width: 600px; max-height: 80vh; overflow-y: auto; }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; color: #666; }
.form-group input, .form-group select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; }
.dialog-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.btn { padding: 8px 16px; border: 1px solid #ddd; background: white; border-radius: 4px; cursor: pointer; }
.member-info { margin-bottom: 20px; }
.member-info p { margin-bottom: 8px; }
.member-info label { color: #666; margin-right: 10px; }
.log-list { max-height: 200px; overflow-y: auto; }
.log-item { display: flex; gap: 15px; padding: 8px 0; border-bottom: 1px solid #eee; align-items: center; }
.log-type { padding: 2px 8px; background: #e3f2fd; border-radius: 4px; font-size: 12px; }
.log-amount { font-weight: bold; }
.log-time { color: #999; font-size: 12px; margin-left: auto; }
.log-remark { color: #666; font-size: 12px; }
</style>
