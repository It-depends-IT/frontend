import { clearStoredToken, getStoredToken, setStoredToken } from '../src/services/tokenStorage';

describe('tokenStorage', () => {
  afterEach(async () => {
    await clearStoredToken();
  });

  it('stores, reads, and clears the auth token', async () => {
    expect(await getStoredToken()).toBeNull();

    await setStoredToken('jwt-abc');
    expect(await getStoredToken()).toBe('jwt-abc');

    await clearStoredToken();
    expect(await getStoredToken()).toBeNull();
  });
});
