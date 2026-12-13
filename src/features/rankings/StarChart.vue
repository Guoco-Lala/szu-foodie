<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { BarChart } from 'echarts/charts'
import { GridComponent } from 'echarts/components'
import { init, use, type EChartsType } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { stars, type Distribution } from '../../types/foodie'

use([BarChart, GridComponent, CanvasRenderer])
const props = defineProps<{ distribution: Distribution }>()
const container = ref<HTMLElement>()
let chart: EChartsType | undefined
let observer: ResizeObserver | undefined

function update() {
  chart?.setOption({
    animation: false,
    grid: { left: 44, right: 16, top: 12, bottom: 24 },
    xAxis: { type: 'value', minInterval: 1 },
    yAxis: { type: 'category', inverse: true, data: stars.map((star) => `${star} 星`) },
    series: [
      {
        type: 'bar',
        data: stars.map((star) => props.distribution[star]),
        barMaxWidth: 18,
        itemStyle: { color: '#387359', borderRadius: [0, 4, 4, 0] },
      },
    ],
  })
}

onMounted(() => {
  if (!container.value) return
  chart = init(container.value)
  update()
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(container.value)
})
watch(() => props.distribution, update)
onUnmounted(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>

<template>
  <div ref="container" class="m01-chart" aria-hidden="true"></div>
  <dl class="m01-star-counts">
    <div v-for="star in stars" :key="star">
      <dt>{{ star }} 星</dt>
      <dd>{{ distribution[star] }} 人</dd>
    </div>
  </dl>
</template>
