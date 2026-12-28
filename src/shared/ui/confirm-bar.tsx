import { useTranslation } from 'react-i18next'

type Props = {
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmBar({ message, confirmLabel, cancelLabel, onConfirm, onCancel }: Props) {
  const { t } = useTranslation('common')
  return (
    <div className="confirm-bar" role="alert">
      <p>{message}</p>
      <div className="confirm-actions">
        <button type="button" autoFocus onClick={onCancel}>
          {cancelLabel ?? t('keepEditing')}
        </button>
        <button type="button" className="danger" onClick={onConfirm}>
          {confirmLabel ?? t('discardChanges')}
        </button>
      </div>
    </div>
  )
}
