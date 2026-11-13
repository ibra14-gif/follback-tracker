import type { ImportProgress, ImportResult } from './parserTypes'

export type WorkerRequest = { type: 'start'; file: File }

export type WorkerResponse = { type: 'progress'; progress: ImportProgress } | { type: 'result'; result: ImportResult }
