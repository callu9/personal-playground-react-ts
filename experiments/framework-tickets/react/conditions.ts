import { readConditions } from '../shared/contract'

export const conditions = readConditions(window.location.search, 'react')
