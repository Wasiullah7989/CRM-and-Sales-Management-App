const { createCompletion, constructorOptions } = vi.hoisted(() => ({
  createCompletion: vi.fn(),
  constructorOptions: vi.fn(),
}));

vi.mock('openai', () => {
  class MockAPIError extends Error {
    status?: number;
  }
  class MockAuthenticationError extends MockAPIError {}
  class MockPermissionDeniedError extends MockAPIError {}
  class MockAPIConnectionError extends MockAPIError {}
  class MockAPIConnectionTimeoutError extends MockAPIConnectionError {}
  class MockOpenAI {
    chat = { completions: { create: createCompletion } };

    constructor(options: unknown) {
      constructorOptions(options);
    }
  }

  return {
    APIConnectionError: MockAPIConnectionError,
    APIConnectionTimeoutError: MockAPIConnectionTimeoutError,
    APIError: MockAPIError,
    AuthenticationError: MockAuthenticationError,
    OpenAI: MockOpenAI,
    PermissionDeniedError: MockPermissionDeniedError,
    default: MockOpenAI,
  };
});

import { GatewayTimeoutException } from '@nestjs/common';
import { APIConnectionTimeoutError, AuthenticationError } from 'openai';
import { CompatibleLlmProvider } from './compatible-llm.provider.js';

const context = {
  name: 'Jordan Example',
  companyName: 'Example Co',
  status: 'QUALIFIED',
  source: 'REFERRAL',
  priority: 'HIGH',
  notes: null,
  recentActivities: [],
};

describe('CompatibleLlmProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LLM_API_KEY', 'test-key');
    vi.stubEnv('LLM_BASE_URL', '');
    vi.stubEnv('LLM_MODEL', '');
    createCompletion.mockResolvedValue({
      choices: [{ message: { content: 'Summary.' } }],
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the gateway defaults with only an API key configured', async () => {
    const provider = new CompatibleLlmProvider();

    await expect(provider.generateSummary(context)).resolves.toBe('Summary.');

    expect(constructorOptions).toHaveBeenCalledWith({
      apiKey: 'test-key',
      baseURL: 'https://openrouter.ai/api/v1',
      timeout: 15_000,
      maxRetries: 0,
    });
    expect(createCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'openai/gpt-4o-mini',
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining(
              'Use only the information provided. Do not invent facts.',
            ),
          }),
        ]),
      }),
    );
  });

  it('requests JSON mode for email drafts', async () => {
    const provider = new CompatibleLlmProvider();

    await provider.generateEmailDraft(context);

    expect(createCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        response_format: { type: 'json_object' },
      }),
    );
  });

  it('reports a clear configuration error when the API key is missing', async () => {
    vi.stubEnv('LLM_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', '');
    const provider = new CompatibleLlmProvider();

    await expect(provider.generateSummary(context)).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('LLM_API_KEY'),
    });
    expect(createCompletion).not.toHaveBeenCalled();
  });

  it('continues supporting the legacy OpenAI configuration', async () => {
    vi.stubEnv('LLM_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', 'legacy-test-key');
    vi.stubEnv('OPENAI_MODEL', 'gpt-4o-mini');
    const provider = new CompatibleLlmProvider();

    await expect(provider.generateSummary(context)).resolves.toBe('Summary.');

    expect(constructorOptions).toHaveBeenCalledWith({
      apiKey: 'legacy-test-key',
      timeout: 15_000,
      maxRetries: 0,
    });
    expect(createCompletion).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gpt-4o-mini' }),
    );
  });

  it('maps provider timeouts to a friendly gateway timeout', async () => {
    createCompletion.mockRejectedValue(
      new APIConnectionTimeoutError({ message: 'request timed out' }),
    );
    const provider = new CompatibleLlmProvider();

    await expect(provider.generateSummary(context)).rejects.toBeInstanceOf(
      GatewayTimeoutException,
    );
  });

  it('maps invalid API credentials to a friendly service error', async () => {
    createCompletion.mockRejectedValue(
      new AuthenticationError(401, {}, 'invalid key', new Headers()),
    );
    const provider = new CompatibleLlmProvider();

    await expect(provider.generateSummary(context)).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('Check LLM_API_KEY'),
    });
  });
});
