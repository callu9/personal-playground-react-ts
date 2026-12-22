<script setup lang="ts">
import {
  assigneeName, assignees, draftFrom, formatDateTime, hasChanges, statusLabels, ticketMessages, ticketStatuses, validateDraft,
  type Ticket,
} from '@shared/tickets'
import { computed, ref } from 'vue'
import { useListQuery } from './listQuery'
import { useSaveTicket } from './ticketQueries'

// The parent passes :key="ticket.id", so opening another ticket starts from a fresh draft.
const { ticket } = defineProps<{ ticket: Ticket }>()
const { navigate } = useListQuery()
const draft = ref(draftFrom(ticket))
const submitted = ref(false)
const { mutate, isPending, isError, isSuccess } = useSaveTicket()
const errors = computed(() => validateDraft(ticket, draft.value))
const changed = computed(() => hasChanges(ticket, draft.value))
const replyError = computed(() => submitted.value ? errors.value.reply : undefined)

function submit() {
  submitted.value = true
  if (errors.value.reply || !changed.value) return
  // v-model keeps writing into draft.value, so the mutation gets a plain copy.
  mutate({ ticket, draft: { ...draft.value } }, {
    onSuccess: (saved) => {
      draft.value = draftFrom(saved)
      submitted.value = false
    },
  })
}
</script>

<template>
  <aside class="ticket-detail" aria-labelledby="detail-title">
    <header>
      <div>
        <p>{{ ticket.id }}</p>
        <h2 id="detail-title">{{ ticket.subject }}</h2>
      </div>
      <button type="button" @click="navigate({ ticket: null })">닫기</button>
    </header>
    <dl class="ticket-detail-meta">
      <div><dt>고객</dt><dd>{{ ticket.customerName }}</dd></div>
      <div><dt>상태</dt><dd>{{ statusLabels[ticket.status] }}</dd></div>
      <div><dt>담당자</dt><dd>{{ assigneeName(ticket.assigneeId) }}</dd></div>
    </dl>
    <p class="ticket-message">{{ ticket.message }}</p>
    <form class="ticket-form" aria-label="티켓 처리" novalidate @submit.prevent="submit">
      <label>상태
        <select v-model="draft.status">
          <option v-for="status in ticketStatuses" :key="status" :value="status">{{ statusLabels[status] }}</option>
        </select>
      </label>
      <label>담당자
        <select v-model="draft.assigneeId">
          <option v-for="{ id, name } in assignees" :key="id" :value="id">{{ name }}</option>
        </select>
      </label>
      <label>답변
        <!-- Not v-model: it skips input while an IME syllable is being composed, which would keep 저장 disabled. -->
        <textarea
          :value="draft.reply"
          rows="4"
          :aria-invalid="replyError ? 'true' : 'false'"
          :aria-describedby="replyError ? 'reply-error' : undefined"
          @input="draft.reply = ($event.target as HTMLTextAreaElement).value"
        />
      </label>
      <p v-if="replyError" id="reply-error" class="field-error">{{ replyError }}</p>
      <div><button type="submit" :disabled="!changed || isPending">{{ isPending ? '저장 중…' : '저장' }}</button></div>
      <p v-if="isError" role="alert" class="form-alert">{{ ticketMessages.saveFailed }}</p>
      <p v-if="isSuccess" role="status" class="form-done">{{ ticketMessages.saved }}</p>
    </form>
    <section aria-labelledby="history-title">
      <h3 id="history-title">처리 이력</h3>
      <ol class="ticket-history">
        <li v-for="item in ticket.history" :key="item.id">
          <p>{{ item.message }}</p>
          <time :datetime="item.createdAt">{{ formatDateTime(item.createdAt) }}</time>
        </li>
      </ol>
    </section>
  </aside>
</template>
