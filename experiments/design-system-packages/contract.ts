export const modes = ['source', 'dist', 'packed'] as const
export type Mode = (typeof modes)[number]

export const environments: Record<Mode, 'monorepo' | 'multirepo'> = { source: 'monorepo', dist: 'monorepo', packed: 'multirepo' }

export const modeLabels: Record<Mode, string> = {
  source: '모노레포 · 소스 읽기',
  dist: '모노레포 · dist 읽기',
  packed: '멀티레포 · 설치한 패키지 파일',
}

export const modeDescriptions: Record<Mode, string> = {
  source: '링크가 가리키는 패키지 폴더의 src를 소비 앱 번들러가 직접 변환합니다. 패키지 package.json의 exports에서 조건 playground-source가 src를 가리킵니다.',
  dist: '같은 링크를 따라가지만 기본 조건의 dist(번들 JS, 타입 선언, CSS)를 읽습니다. 소비 앱 빌드 전에 UI 패키지를 먼저 빌드해야 합니다.',
  packed: '설치한 복사본의 dist를 읽습니다. 복사본에는 npm pack이 files 기준으로 묶은 파일만 있고, 새 코드를 받으려면 새 버전을 만들어 다시 설치해야 합니다.',
}

export const resolvedPaths: Record<Mode, string> = {
  source: 'node_modules/@playground/ds-ui → 링크 → packages/ui/src/index.ts',
  dist: 'node_modules/@playground/ds-ui → 링크 → packages/ui/dist/index.js',
  packed: 'consumer/node_modules/@playground/ds-ui/dist/index.js (tarball에서 풀어 낸 복사본)',
}
