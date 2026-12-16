const TOKEN_STORAGE_KEY = 'umcg_auth_token';

let memoryToken: string | null = null;

function getSessionStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis && globalThis.sessionStorage) {
      return globalThis.sessionStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getStoredToken(): Promise<string | null> {
  const storage = getSessionStorage();

  if (!storage) {
    return memoryToken;
  }

  try {
    return storage.getItem(TOKEN_STORAGE_KEY) ?? memoryToken;
  } catch {
    return memoryToken;
  }
}

export async function setStoredToken(token: string): Promise<void> {
  memoryToken = token;
  const storage = getSessionStorage();
  if (storage) {
    try {
      storage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      return;
    }
  }
}

export async function clearStoredToken(): Promise<void> {
  memoryToken = null;
  const storage = getSessionStorage();
  if (storage) {
    try {
      storage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      return;
    }
  }
}
