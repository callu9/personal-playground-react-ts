import { createRoot } from 'react-dom/client'
import { Badge, Button, Card, uiBuild } from '@playground/ds-ui'
import '@playground/ds-ui/styles.css'

function App() {
  return (
    <main>
      <h1>Orders</h1>
      <Button kind="primary">Save</Button> <Button kind="quiet">Cancel</Button> <Badge tone="ok">Paid</Badge>
      <Card title="Summary">Three orders are waiting for approval.</Card>
      <small id="ui-build">{uiBuild}</small>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
