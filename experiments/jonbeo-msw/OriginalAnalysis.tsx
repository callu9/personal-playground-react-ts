import { originalResults } from './recorded'
import styles from './lab.module.css'

const repo = 'https://github.com/callu9/jonbeo-next-ts'
const before = `${repo}/blob/d68ac41/src`

export function OriginalAnalysis() {
  return (
    <div className={styles.originalAnalysis}>
      <article>
        <h3>첫 화면을 막은 조건</h3>
        <p>
          변경 전 커밋 <code>d68ac41</code>의 <code>MSWComponent</code>는 페이지 전체를 감싸고, 워커가 준비될 때까지 자식을 렌더링하지 않았습니다.
          다음 커밋 <code>76f9ac6</code>이 이 대기를 제거했습니다.
        </p>
        <pre><code>if (!mswReady) return null;</code></pre>
        <div className={styles.sourceLinks}>
          <a href={`${before}/providers/MSWComponent.tsx#L6-L20`}>Provider의 초기 렌더링 조건</a>
          <a href={`${repo}/commit/76f9ac6`}>대기 제거 diff</a>
        </div>
      </article>
      <article>
        <h3>데이터가 실제로 들어온 경로</h3>
        <p>
          종목은 두 커밋 모두 서버가 <code>portfolio.json</code>을 읽어 전달했습니다.
          측정 중 브라우저가 보낸 포트폴리오 요청은 <strong>0건</strong>이었습니다.
        </p>
        <div className={styles.sourceLinks}>
          <a href={`${before}/app/page.tsx#L16-L32`}>서버 페이지와 props 전달</a>
          <a href={`${before}/data/portfolio.ts#L1-L6`}>fixture 읽기</a>
        </div>
      </article>
      <article>
        <h3>화면이 뜬 뒤의 클릭 지연</h3>
        <p>
          통화 전환 버튼의 지연은 대부분 클릭 이벤트 처리였고, 이 코드 경로는 두 커밋이 같습니다.
          이벤트 처리 중앙값은 {originalResults.eventProcessingMs[0]} → {originalResults.eventProcessingMs[1]} ms였습니다.
        </p>
        <div className={styles.sourceLinks}>
          <a href={`${before}/components/UnitButton.tsx#L4-L14`}>통화 버튼의 클릭 처리</a>
          <a href={`${before}/components/portfolio/StockListItem.tsx#L19-L52`}>종목 행의 구독과 금액 표시</a>
        </div>
      </article>
    </div>
  )
}
