<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2>智选饭店ERP</h2>
      </div>
      <nav class="sidebar-nav">
        <router-link to="/" class="nav-item" exact>
          <span class="icon">📊</span>
          <span>数据看板</span>
        </router-link>
        <router-link to="/orders" class="nav-item">
          <span class="icon">📋</span>
          <span>订单管理</span>
        </router-link>
        <router-link to="/orders/new" class="nav-item">
          <span class="icon">🖊️</span>
          <span>开台点餐</span>
        </router-link>
        <router-link to="/kitchen" class="nav-item">
          <span class="icon">👨‍🍳</span>
          <span>后厨看板</span>
        </router-link>
        <router-link to="/dishes" class="nav-item">
          <span class="icon">🍽️</span>
          <span>菜品管理</span>
        </router-link>
        <router-link to="/tables" class="nav-item">
          <span class="icon">🪑</span>
          <span>桌台管理</span>
        </router-link>
        <router-link to="/inventory" class="nav-item">
          <span class="icon">📦</span>
          <span>库存管理</span>
        </router-link>
        <router-link to="/purchase" class="nav-item">
          <span class="icon">🛒</span>
          <span>采购管理</span>
        </router-link>
        <router-link to="/finance" class="nav-item">
          <span class="icon">💰</span>
          <span>财务管理</span>
        </router-link>
        <router-link to="/users" class="nav-item">
          <span class="icon">👥</span>
          <span>员工管理</span>
        </router-link>
        <router-link to="/members" class="nav-item">
          <span class="icon">🎫</span>
          <span>会员管理</span>
        </router-link>
      </nav>
    </aside>
    <main class="main-content">
      <header class="header">
        <div class="header-left">
          <h3>{{ pageTitle }}</h3>
        </div>
        <div class="header-right">
          <span class="user-name">{{ authStore.user?.name }}</span>
          <span class="user-role">({{ authStore.user?.role_name }})</span>
          <button @click="handleLogout" class="logout-btn">退出</button>
        </div>
      </header>
      <div class="content">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const pageTitle = computed(() => {
  const titles = {
    'Dashboard': '数据看板',
    'Orders': '订单管理',
    'NewOrder': '开台点餐',
    'Kitchen': '后厨看板',
    'Dishes': '菜品管理',
    'Tables': '桌台管理',
    'Inventory': '库存管理',
    'Purchase': '采购管理',
    'Finance': '财务管理',
    'Users': '员工管理',
    'Members': '会员管理'
  }
  return titles[route.name] || '智选饭店ERP'
})

const handleLogout = () => {
  authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 220px;
  background: #2c3e50;
  color: white;
  position: fixed;
  height: 100vh;
  overflow-y: auto;
}

.sidebar-header {
  padding: 20px;
  text-align: center;
  border-bottom: 1px solid #34495e;
}

.sidebar-header h2 {
  font-size: 18px;
  color: #ecf0f1;
}

.sidebar-nav {
  padding: 10px 0;
}

.nav-item {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  color: #bdc3c7;
  text-decoration: none;
  transition: all 0.3s;
}

.nav-item:hover,
.nav-item.router-link-active {
  background: #34495e;
  color: white;
}

.nav-item .icon {
  margin-right: 10px;
  font-size: 16px;
}

.main-content {
  flex: 1;
  margin-left: 220px;
}

.header {
  height: 60px;
  background: white;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.header-left h3 {
  color: #333;
  font-size: 18px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-name {
  color: #333;
  font-weight: 500;
}

.user-role {
  color: #999;
  font-size: 12px;
}

.logout-btn {
  padding: 6px 15px;
  background: #e74c3c;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.logout-btn:hover {
  background: #c0392b;
}

.content {
  padding: 20px;
}
</style>
