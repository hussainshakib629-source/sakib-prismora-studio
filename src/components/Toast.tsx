import { useStudioStore } from '../store/useStudioStore';

export function Toast() {
  const toastMsg = useStudioStore((s) => s.toastMsg);
  return (
    <div id="toast" className={toastMsg ? 'show' : ''} role="status" aria-live="polite">
      {toastMsg}
    </div>
  );
}
