// React glue around the OnlineStatus singleton.
//
// `useOnlineStatus()` returns whether the device currently treats the
// server as reachable. The hook subscribes to the controller, so any
// flip from the HTTP client (success / failure recorded mid-request)
// pushes a re-render to subscribers without polling.
//
// While the status is still 'unknown' (no request has been made yet)
// we optimistically treat the app as online — screens default to their
// normal behavior, and the first failed request will demote things.

import { useEffect, useState } from 'react';

import { OnlineStatus, type Status } from './OnlineStatus';

export function useOnlineStatus(): boolean {
  const [status, setStatus] = useState<Status>(OnlineStatus.get());
  useEffect(() => OnlineStatus.subscribe(setStatus), []);
  return status !== 'offline';
}
