interface Props {
  message: string;
  onDismiss?: () => void;
}

export function ErrorBanner({ message, onDismiss }: Props) {
  if (!message) return null;

  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-3">
      <span className="text-red-500 shrink-0 mt-0.5">!</span>
      <p className="text-red-700 text-sm flex-1">{message}</p>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-red-400 hover:text-red-600 shrink-0"
        >
          ×
        </button>
      )}
    </div>
  );
}
