<script setup lang="ts">
import { computed } from 'vue'
import TicketDetail from './TicketDetail.vue'
import TicketFilters from './TicketFilters.vue'
import TicketList from './TicketList.vue'
import { useListQuery } from './listQuery'
import { useTickets } from './ticketQueries'
import { useUiStore } from './uiStore'

const { query } = useListQuery()
const { data } = useTickets()
const ui = useUiStore()
const selected = computed(() => data.value?.find((ticket) => ticket.id === query.value.ticket))
</script>

<template>
  <div class="tickets-app" data-framework="vue">
    <header class="tickets-header">
      <div>
        <h1>티켓 목록</h1>
        <p>고객 문의를 검색하고 처리 상태를 바꿉니다.</p>
      </div>
      <button type="button" :aria-pressed="ui.density === 'compact'" @click="ui.toggleDensity">촘촘하게 보기</button>
    </header>
    <TicketFilters />
    <div class="tickets-body">
      <TicketList />
      <TicketDetail v-if="selected" :key="selected.id" :ticket="selected" />
    </div>
  </div>
</template>
