import type { ClientRequest, ClientResponse } from '../platform/protocol';

export async function sendToBackground(request: ClientRequest): Promise<ClientResponse> {
  try {
    const response: unknown = await chrome.runtime.sendMessage(request);
    if (!response || typeof response !== 'object' || !('ok' in response)) {
      return { ok: false, error: 'The timer did not respond.', state: null };
    }
    return response as ClientResponse;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The timer could not be reached.';
    return { ok: false, error: message, state: null };
  }
}
