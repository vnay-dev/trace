type Props = {
  title: string
  body: string
  actionLabel?: string
  onAction?: () => void
  primary?: boolean
}

export function StatePanel({
  title,
  body,
  actionLabel,
  onAction,
  primary,
}: Props) {
  return (
    <div className="state-panel">
      <h2>{title}</h2>
      <p>{body}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          className={`btn ${primary ? 'btn-primary' : ''}`}
          onClick={onAction}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}
