<script setup lang="ts">
import { filterTickets, pageOf } from '@shared/tickets'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import TicketRow from './TicketRow.vue'
import { conditions } from './conditions'
import { useListQuery } from './listQuery'
import { useTickets } from './ticketQueries'
import { useUiStore } from './uiStore'

const { query, navigate } = useListQuery()
const { data, isPending, isError, refetch } = useTickets()
// Habit variant: destructuring the store copies the value once, so the table never sees a later toggle.
const { density } = conditions.variant === 'store-destructure' ? useUiStore() : storeToRefs(useUiStore())
const filtered = computed(() => data.value ? filterTickets(data.value, query.value) : [])
const current = computed(() => pageOf(filtered.value, query.value.page, conditions.pageSize))
</script>

<template>
  <section class="tickets-results" aria-labelledby="results-title">
    <h2 id="results-title">검색 결과<span v-if="data" class="tickets-count">{{ filtered.length }}건</span></h2>
    <p v-if="isPending" role="status">티켓을 불러오는 중입니다.</p>
    <template v-else-if="isError">
      <p role="alert">티켓을 불러오지 못했습니다.</p>
      <button type="button" @click="refetch()">다시 시도</button>
    </template>
    <p v-else-if="filtered.length === 0" role="status">조건에 맞는 티켓이 없습니다.</p>
    <template v-else>
      <div class="tickets-table-scroll" role="region" aria-label="티켓 목록 표" tabindex="0">
        <table class="tickets-table" :data-density="density">
          <thead>
            <tr><th scope="col">번호</th><th scope="col">제목</th><th scope="col">고객</th><th scope="col">상태</th><th scope="col">담당자</th><th scope="col">최종 업데이트</th></tr>
          </thead>
          <tbody>
            <TicketRow v-for="ticket in current.items" :key="ticket.id" :ticket="ticket" :selected="ticket.id === query.ticket" />
          </tbody>
        </table>
      </div>
      <nav class="tickets-pager" aria-label="페이지 이동">
        <button type="button" :disabled="current.page <= 1" @click="navigate({ page: current.page - 1 })">이전</button>
        <span>{{ current.page }} / {{ current.pageCount }}</span>
        <button type="button" :disabled="current.page >= current.pageCount" @click="navigate({ page: current.page + 1 })">다음</button>
      </nav>
    </template>
  </section>
</template>
