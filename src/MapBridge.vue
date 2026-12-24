<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watchEffect } from 'vue'
import { createRoot, type Root } from 'react-dom/client'
import { createElement } from 'react'
import SeatMap from './SeatMap'
const props = defineProps<{ busy: string[]; selected: string; filter: string }>()
const emit = defineEmits<{ pick: [seat: string] }>()
const host = ref<HTMLDivElement>()
let root: Root
onMounted(() => {
  root = createRoot(host.value!)
  watchEffect(() => root.render(createElement(SeatMap, { ...props, onPick: (s) => emit('pick', s) })))
})
onBeforeUnmount(() => root.unmount())
</script>
<template><div ref="host"></div></template>
