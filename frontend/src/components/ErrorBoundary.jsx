import { Component } from 'react'
import { btnPrimary, pageNarrow, pageTitle, subtitle } from '../ui'

/** Catches render crashes so a page shows a message instead of going blank */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { crashed: false }
  }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info)
  }

  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <main className={pageNarrow}>
        <h1 className={pageTitle}>Something went wrong</h1>
        <p className={subtitle}>
          This page hit an unexpected error. Reloading usually fixes it.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`mt-4 ${btnPrimary}`}
        >
          Reload
        </button>
      </main>
    )
  }
}
