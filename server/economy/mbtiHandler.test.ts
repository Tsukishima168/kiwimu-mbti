import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '../../types/vercel';

const rpc = vi.fn();
vi.mock('./supabaseAdmin.js', () => ({
  getEconomyAdminClient: () => ({ rpc, auth: { getUser: vi.fn() } }),
}));

const { handleMbtiEconomyRequest } = await import('./mbtiHandler');

function request(): VercelRequest {
  return {
    method: 'POST',
    headers: { origin: 'https://kiwimu.com', host: 'kiwimu.com', 'sec-fetch-site': 'same-origin' },
    body: { quiz_version: 'v1-40' },
  } as unknown as VercelRequest;
}

function response() {
  const state: { status?: number; body?: any } = {};
  const res = {
    setHeader() { return res; },
    status(code: number) { state.status = code; return res; },
    json(body: unknown) { state.body = body; return res; },
    end() { return res; },
  } as unknown as VercelResponse;
  return { res, state };
}

afterEach(() => { vi.restoreAllMocks(); rpc.mockReset(); });

describe('MBTI economy RPC failures', () => {
  it('treats a missing RPC as rollout disabled without logging an error', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'not found' } });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { res, state } = response();

    await handleMbtiEconomyRequest(request(), res, 'attempt');

    expect(state.status).toBe(503);
    expect(state.body).toMatchObject({ code: 'ROLLOUT_DISABLED' });
    expect(error).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('still logs other RPC failures as errors', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: '57014', message: 'timeout' } });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { res, state } = response();

    await handleMbtiEconomyRequest(request(), res, 'attempt');

    expect(state.status).toBe(503);
    expect(state.body).toMatchObject({ code: 'ROLLOUT_DISABLED' });
    expect(error).toHaveBeenCalledOnce();
  });
});
