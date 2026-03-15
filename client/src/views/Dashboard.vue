<template>
  <div class="dashboard">
    <!-- 概览卡片 -->
    <div class="overview-cards">
      <div class="card">
        <div class="card-icon" style="background: #3498db;">📋</div>
        <div class="card-content">
          <p class="card-title">今日订单</p>
          <p class="card-value">{{ overview.orders?.total_orders || 0 }}</p>
        </div>
      </div>
      <div class="card">
        <div class="card-icon" style="background: #27ae60;">💰</div>
        <div class="card-content">
          <p class="card-title">今日营收</p>
          <p class="card-value">¥{{ (overview.income?.total || 0).toFixed(2) }}</p>
        </div>
      </div>
      <div class="card">
        <div class="card-icon" style="background: #e74c3c;">📦</div>
        <div class="card-content">
          <p class="card-title">库存预警</p>
          <p class="card-value">{{ overview.low_stock || 0 }}</p>
        </div>
      </div>
      <div class="card">
        <div class="card-icon" style="background: #f39c12;">🪑</div>
        <div class="card-content">
          <p class="card-title">空闲桌台</p>
          <p class="card-value">{{ overview.tables?.free_tables || 0 }} / {{ overview.tables?.total || 0 }}</p>
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <div class="charts-row">
      <div class="chart-box">
        <h3>销售趋势 (近7天)</h3>
        <div ref="trendChart" style="width: 100%; height: 300px;"></div>
      </div>
      <div class="chart-box">
        <h3>菜品销量排行</h3>
        <div ref="rankChart" style="width: 100%; height: 300px;"></div>
      </div>
    </div>

    <!-- 待处理事项 -->
    <div class="pending-section">
      <h3>待处理事项</h3>
      <div class="pending-list">
        <div class="pending-item" v-if="overview.orders?.pending_orders > 0">
          <span class="pending-icon">🆕</span>
          <span>待处理订单: {{ overview.orders?.pending_orders }} 单</span>
          <router-link to="/orders">查看</router-link>
        </div>
        <div class="pending-item" v-if="overview.orders?.cooking_orders > 0">
          <span class="pending-icon">👨‍🍳</span>
          <span>制作中订单: {{ overview.orders?.cooking_orders }} 单</span>
          <router-link to="/kitchen">查看</router-link>
        </div>
        <div class="pending-item" v-if="overview.low_stock > 0">
          <span class="pending-icon">⚠️</span>
          <span>库存不足: {{ overview.low_stock }} 种物品</span>
          <router-link to="/inventory">查看</router-link>
        </div>
        <div class="pending-item" v-if="!overview.orders?.pending_orders && !overview.low_stock">
          <span class="pending-icon">✅</span>
          <span>暂无待处理事项</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import api from '../api'
import * as echarts from 'echarts'

const overview = ref({})
const trendChart = ref(null)
const rankChart = ref(null)

const fetchOverview = async () => {
  try {
    overview.value = await api.get('/dashboard/overview')
  } catch (error) {
    console.error('获取概览失败:', error)
  }
}

const fetchTrendData = async () => {
  try {
    const data = await api.get('/dashboard/sales-trend', { params: { days: 7 } })

    nextTick(() => {
      const chart = echarts.init(trendChart.value)
      const dates = data.map(d => d.date.slice(5))
      const incomes = data.map(d => d.total_income || 0)

      chart.setOption({
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: dates },
        yAxis: { type: 'value', name: '营收(元)' },
        series: [{
          data: incomes,
          type: 'line',
          smooth: true,
          areaStyle: { opacity: 0.3 },
          itemStyle: { color: '#3498db' }
        }]
      })
    })
  } catch (error) {
    console.error('获取趋势数据失败:', error)
  }
}

const fetchRankData = async () => {
  try {
    const data = await api.get('/dashboard/dish-rankings', { params: { limit: 8 } })

    nextTick(() => {
      const chart = echarts.init(rankChart.value)
      const names = data.map(d => d.dish_name)
      const quantities = data.map(d => d.total_quantity)

      chart.setOption({
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'value' },
        yAxis: { type: 'category', data: names.reverse() },
        series: [{
          data: quantities.reverse(),
          type: 'bar',
          itemStyle: { color: '#27ae60' }
        }]
      })
    })
  } catch (error) {
    console.error('获取排行数据失败:', error)
  }
}

onMounted(() => {
  fetchOverview()
  fetchTrendData()
  fetchRankData()
})
</script>

<style scoped>
.dashboard {
  max-width: 1400px;
}

.overview-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 20px;
}

.card {
  background: white;
  padding: 20px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  gap: 15px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.card-icon {
  width: 50px;
  height: 50px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.card-title {
  color: #999;
  font-size: 14px;
  margin-bottom: 5px;
}

.card-value {
  color: #333;
  font-size: 24px;
  font-weight: bold;
}

.charts-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}

.chart-box {
  background: white;
  padding: 20px;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.chart-box h3 {
  margin-bottom: 15px;
  color: #333;
}

.pending-section {
  background: white;
  padding: 20px;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.pending-section h3 {
  margin-bottom: 15px;
  color: #333;
}

.pending-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pending-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 5px;
}

.pending-icon {
  font-size: 18px;
}

.pending-item a {
  margin-left: auto;
  color: #3498db;
  text-decoration: none;
}
</style>
