import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const density = ref<'comfortable' | 'compact'>('comfortable')
  const toggleDensity = () => { density.value = density.value === 'compact' ? 'comfortable' : 'compact' }
  return { density, toggleDensity }
})
