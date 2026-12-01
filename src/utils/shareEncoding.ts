export interface SharePayload {
  code: string;
  message: string;
  sentAt: string;
}

export const PERMANENT_ACCESS_NOTICE =
  'Your Workbench Access Code is intended for your personal use and must not be shared with others. Sharing or distributing your code may result in its revocation, after which it will no longer be valid. Some access codes may support multiple uses, but this does not permit sharing. Please keep your code private to ensure uninterrupted access to exclusive Workbench features.';

export function encodeSharePayload(payload: SharePayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharePayload(rawInput: string): SharePayload | null {
  try {
    const token = extractShareToken(rawInput);
    if (!token) {
      return null;
    }

    let base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }

    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }

    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharePayload>;

    if (typeof parsed.code !== 'string' || typeof parsed.message !== 'string') {
      return null;
    }

    return {
      code: parsed.code,
      message: parsed.message,
      sentAt: typeof parsed.sentAt === 'string' ? parsed.sentAt : '',
    };
  } catch {
    return null;
  }
}

export function extractShareToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  const hashMatch = trimmed.match(/#share=([A-Za-z0-9_-]+)/);
  if (hashMatch?.[1]) {
    return hashMatch[1];
  }

  const queryMatch = trimmed.match(/[?&]share=([A-Za-z0-9_-]+)/);
  if (queryMatch?.[1]) {
    return queryMatch[1];
  }

  if (/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function buildShareUrl(payload: SharePayload): string {
  const encoded = encodeSharePayload(payload);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#share=${encoded}`;
}
