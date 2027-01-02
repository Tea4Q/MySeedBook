/** @jest-environment node */
const mockGetUser = jest.fn();
const mockCreateClient = jest.fn(() => ({ auth: { getUser: mockGetUser } }));

jest.mock('https://esm.sh/@supabase/supabase-js@2', () => ({
  createClient: mockCreateClient,
}), { virtual: true });

type Handler = (request: Request) => Promise<Response>;

const environment: Record<string, string> = {
  SUPABASE_URL: 'https://example.test',
  SUPABASE_ANON_KEY: 'test-anon-key',
  REVENUECAT_SECRET_KEY: 'test-revenuecat-key',
};

let originalDeno: PropertyDescriptor | undefined;
let fetchMock: jest.SpyInstance;

function loadHandler(values: Record<string, string> = environment): Handler {
  let handler: Handler | undefined;
  Object.defineProperty(globalThis, 'Deno', {
    configurable: true,
    value: {
      env: { get: (name: string) => values[name] },
      serve: (callback: Handler) => { handler = callback; },
    },
  });
  jest.isolateModules(() => {
    require('../index');
  });
  if (!handler) throw new Error('Edge Function did not register a handler.');
  return handler;
}

function request(authorization?: string): Request {
  return new Request('https://example.test/function', {
    method: 'POST',
    headers: authorization ? { Authorization: authorization } : {},
  });
}

function expectCors(response: Response) {
  expect(response.headers.get('access-control-allow-origin')).toBe('*');
  expect(response.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
  expect(response.headers.get('access-control-allow-headers')?.split(', ')).toEqual(
    expect.arrayContaining(['authorization', 'x-client-info', 'apikey', 'content-type', 'x-client-platform'])
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  originalDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  fetchMock = jest.spyOn(globalThis, 'fetch');
  mockGetUser.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null });
});

afterEach(() => {
  fetchMock.mockRestore();
  if (originalDeno) Object.defineProperty(globalThis, 'Deno', originalDeno);
  else Reflect.deleteProperty(globalThis, 'Deno');
});

it('answers unauthenticated preflight with the requested CORS permissions', async () => {
  const handler = loadHandler();
  const response = await handler(new Request('https://example.test/function', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://app.example.test',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization, apikey, content-type, x-client-info, x-client-platform',
    },
  }));
  expect(response.status).toBe(200);
  expectCors(response);
  expect(mockCreateClient).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

it('preserves authenticated voice entitlement results', async () => {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({
    subscriber: {
      entitlements: {
        voice: { product_identifier: 'voice_monthly', expires_date: '2030-01-01T00:00:00Z' },
        essential: { product_identifier: 'essential_yearly' },
      },
    },
  }), { status: 200 }));
  const response = await loadHandler()(request('Bearer test-token'));
  expect(response.status).toBe(200);
  expectCors(response);
  expect(await response.json()).toEqual({
    tier: 'voice',
    isPremium: true,
    isVoice: true,
    aiVoiceActive: true,
    planType: 'monthly',
    expirationDate: '2030-01-01T00:00:00Z',
    productIdentifier: 'voice_monthly',
  });
  expect(mockCreateClient).toHaveBeenCalledWith(
    environment.SUPABASE_URL,
    environment.SUPABASE_ANON_KEY,
    {
      global: { headers: { Authorization: 'Bearer test-token' } },
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
  expect(mockGetUser).toHaveBeenCalledTimes(1);
});

it('preserves free entitlement results', async () => {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ subscriber: { entitlements: {} } })));
  const response = await loadHandler()(request('Bearer test-token'));
  expect(response.status).toBe(200);
  expectCors(response);
  expect(await response.json()).toEqual({
    tier: 'free', isPremium: false, isVoice: false, aiVoiceActive: false,
    planType: null, expirationDate: null, productIdentifier: null,
  });
});

it('retains the missing-configuration error', async () => {
  const response = await loadHandler({})(request('Bearer test-token'));
  expect(response.status).toBe(500);
  expectCors(response);
  expect(await response.json()).toEqual({ error: 'Server configuration is incomplete.' });
  expect(mockCreateClient).not.toHaveBeenCalled();
});

it('rejects missing and invalid authentication', async () => {
  const handler = loadHandler();
  const missing = await handler(request());
  expect(missing.status).toBe(401);
  expectCors(missing);
  expect(mockCreateClient).not.toHaveBeenCalled();

  mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('invalid token') });
  const invalid = await handler(request('Bearer invalid'));
  expect(invalid.status).toBe(401);
  expectCors(invalid);
  expect(await invalid.json()).toEqual({ error: 'Unauthorized.' });
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([[404, 200], [503, 502]])(
  'preserves the RevenueCat %i error response status %i',
  async (upstreamStatus, expectedStatus) => {
    fetchMock.mockResolvedValue(new Response('private upstream response', { status: upstreamStatus }));
    const response = await loadHandler()(request('Bearer test-token'));
    expect(response.status).toBe(expectedStatus);
    expectCors(response);
    expect(await response.json()).toEqual({ error: 'Could not refresh subscription access.' });
  }
);

it.each(['network', 'parsing'])(
  'returns a generic CORS-enabled 500 for an unexpected %s failure',
  async (failure) => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    if (failure === 'network') {
      fetchMock.mockRejectedValue(new Error('private token and customer information'));
    } else {
      fetchMock.mockResolvedValue(new Response('private malformed response', { status: 200 }));
    }
    const response = await loadHandler()(request('Bearer test-token'));
    expect(response.status).toBe(500);
    expectCors(response);
    expect(await response.json()).toEqual({ error: 'Could not refresh subscription access.' });
    expect(log).toHaveBeenCalledWith('Unexpected error while checking subscription access.');
    log.mockRestore();
  }
);
