import { computed, inject, Injectable } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { ActivatedRoute, Router } from '@angular/router'
import { changeQuery, parseQuery, queryParams, type ListQuery } from '@shared/tickets'

@Injectable({ providedIn: 'root' })
export class ListQueryService {
  private readonly router = inject(Router)
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap)
  readonly query = computed(() => {
    const params = this.params()
    return parseQuery((name) => params?.get(name))
  })

  // `merge` keeps parameters this screen does not own; null removes a parameter.
  navigate(change: Partial<ListQuery>, mode: 'push' | 'replace' = 'push') {
    return this.router.navigate([], {
      queryParams: queryParams(changeQuery(this.query(), change)),
      queryParamsHandling: 'merge',
      replaceUrl: mode === 'replace',
    })
  }
}
