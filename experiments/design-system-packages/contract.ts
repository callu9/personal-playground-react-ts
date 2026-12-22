export const modes = ['source', 'dist', 'packed'] as const
export type Mode = (typeof modes)[number]

export const environments: Record<Mode, 'monorepo' | 'multirepo'> = { source: 'monorepo', dist: 'monorepo', packed: 'multirepo' }

export const modeLabels: Record<Mode, string> = {
  source: '모노레포 · 소스 읽기',
  dist: '모노레포 · dist 읽기',
  packed: '멀티레포 · 설치한 패키지 파일',
}

export const modeDescriptions: Record<Mode, string> = {
  source: 'node_modules의 패키지가 같은 저장소의 패키지 폴더를 가리키는 심볼릭 링크입니다. 사용자 정의 export 조건 playground-source를 켜서 앱의 번들러가 패키지의 src를 직접 컴파일합니다.',
  dist: '같은 링크를 따라가지만 앱은 미리 빌드해 둔 dist를 읽습니다. UI를 고치면 패키지를 먼저 빌드해야 합니다.',
  packed: 'npm pack으로 묶은 파일(tarball)을 설치해 node_modules에 복사본을 둡니다. 복사본에는 files에 적은 파일만 있고, 새 코드는 새 버전을 다시 설치해야 받습니다.',
}

export const resolvedPaths: Record<Mode, string> = {
  source: 'node_modules/@playground/ds-ui → 링크 → packages/ui/src/index.ts',
  dist: 'node_modules/@playground/ds-ui → 링크 → packages/ui/dist/index.js',
  packed: 'consumer/node_modules/@playground/ds-ui/dist/index.js (tarball에서 풀어 낸 복사본)',
}
