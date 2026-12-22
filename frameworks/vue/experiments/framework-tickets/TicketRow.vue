<script setup lang="ts">
import { assigneeName, formatDateTime, probe, statusLabels, type Ticket } from '@shared/tickets'
import { computed, onBeforeMount, onBeforeUpdate, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { conditions } from './conditions'
import { useListQuery } from './listQuery'

const { ticket, selected } = defineProps<{ ticket: Ticket; selected: boolean }>()
const { locationFor } = useListQuery()
const router = useRouter()
const open = ref(false)
// The link reads the route query, so it recomputes on every navigation. A new location object each time counts as a
// change and re-renders every row, as React does without memo; a string that comes out the same stops there.
const to = conditions.variant === 'string-href'
  ? computed(() => router.resolve(locationFor({ ticket: ticket.id })).fullPath)
  : computed(() => locationFor({ ticket: ticket.id }))
// One count per render, matching the React row body and the Angular row template.
onBeforeMount(() => probe.rowRenders++)
onBeforeUpdate(() => probe.rowRenders++)
</script>

<template>
  <tr :aria-current="selected ? 'true' : undefined">
    <td>{{ ticket.id }}</td>
    <td>
      <!-- A plain RouterLink counts every query-only link as exact-active and marks all of them aria-current="page". -->
      <RouterLink v-slot="{ href, navigate }" :to="to" custom>
        <a :href="href" @click="navigate">{{ ticket.subject }}</a>
      </RouterLink>
      <button type="button" class="preview-toggle" :aria-expanded="open" :aria-label="`${ticket.id} 미리보기`" @click="open = !open">
        {{ open ? '접기' : '미리보기' }}
      </button>
      <p v-if="open" class="ticket-preview">{{ ticket.message }}</p>
    </td>
    <td>{{ ticket.customerName }}</td>
    <td><span class="status" :data-status="ticket.status">{{ statusLabels[ticket.status] }}</span></td>
    <td>{{ assigneeName(ticket.assigneeId) }}</td>
    <td><time :datetime="ticket.updatedAt">{{ formatDateTime(ticket.updatedAt) }}</time></td>
  </tr>
</template>
