import { create } from 'zustand'

type Density = 'comfortable' | 'compact'

export const useUiStore = create<{ density: Density; toggleDensity: () => void }>((set) => ({
  density: 'comfortable',
  toggleDensity: () => set((state) => ({ density: state.density === 'compact' ? 'comfortable' : 'compact' })),
}))
