<script setup lang="ts">
import { assignees, statusLabels, ticketStatuses } from '@shared/tickets'
import { useListQuery } from './listQuery'

const { field } = useListQuery()
const keyword = field('q', 'replace')
const status = field('status')
const assignee = field('assignee')
const sort = field('sort')
</script>

<template>
  <form class="tickets-filters" role="search" aria-label="티켓 검색 및 필터" @submit.prevent>
    <label>검색어
      <!-- v-model waits until an IME syllable is committed; listening to input filters while Korean is being composed. -->
      <input :value="keyword" type="search" placeholder="티켓 번호, 제목, 고객명" @input="keyword = ($event.target as HTMLInputElement).value">
    </label>
    <label>상태
      <select v-model="status">
        <option value="all">전체 상태</option>
        <option v-for="value in ticketStatuses" :key="value" :value="value">{{ statusLabels[value] }}</option>
      </select>
    </label>
    <label>담당자
      <select v-model="assignee">
        <option value="all">전체 담당자</option>
        <option v-for="{ id, name } in assignees" :key="id" :value="id">{{ name }}</option>
      </select>
    </label>
    <label>정렬
      <select v-model="sort">
        <option value="recent">최근 업데이트순</option>
        <option value="oldest">오래된순</option>
      </select>
    </label>
  </form>
</template>
