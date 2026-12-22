import { Injectable, signal } from '@angular/core'

@Injectable({ providedIn: 'root' })
export class UiStore {
  readonly density = signal<'comfortable' | 'compact'>('comfortable')
  toggleDensity() { this.density.update((value) => value === 'compact' ? 'comfortable' : 'compact') }
}
