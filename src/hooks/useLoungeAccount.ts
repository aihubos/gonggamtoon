import { useSyncExternalStore } from 'react';
import { getLoungeSnapshot, subscribeLounge } from '../api/lounge';

export function useLoungeAccount() {
  return useSyncExternalStore(subscribeLounge, getLoungeSnapshot, getLoungeSnapshot);
}
