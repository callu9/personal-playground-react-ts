<script setup lang="ts">
import { watch } from 'vue'

const { ticketId } = defineProps<{ ticketId: string }>()
// React habit: hand the prop to the watcher the way it would go into a dependency array.
watch(ticketId, () => console.log('ticket changed'))
</script>

<template><p>{{ ticketId }}</p></template>
