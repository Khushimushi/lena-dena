import { useState } from 'react';
import { getErrorMessage } from '../api/axios';

// A button action: optional "Are you sure?" -> mark busy -> run -> show the error if it fails.
// `pending` is the `id` passed to run() (default true), so a list can tell which row is busy.
// `keepBusy`: stay busy after success, for actions that reload or leave the page anyway,
// so the buttons can't be clicked again in between.
//
// const { pending, error, run } = useAction();
// run(() => deleteItem(id), { confirm: 'Delete this?' });
export function useAction() {
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');

  const run = async (task, { confirm, id = true, keepBusy = false } = {}) => {
    if (confirm && !window.confirm(confirm)) return;
    setPending(id);
    setError('');
    try {
      await task();
      if (!keepBusy) setPending(null);
    } catch (err) {
      setError(getErrorMessage(err));
      setPending(null);
    }
  };

  return { pending, error, run };
}
