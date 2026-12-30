import type { View } from '@/state/ui'

/** Ansichten, mit denen die App wieder starten kann. */
export const VIEWS = ['home', 'search', 'library', 'liked', 'history', 'local', 'podcasts', 'books', 'profile', 'settings', 'spotify'] as const satisfies readonly View[]
