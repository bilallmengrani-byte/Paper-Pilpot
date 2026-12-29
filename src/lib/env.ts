import { type ClientEnv, clientEnvSchema } from '@paperpilot/shared';

export interface EnvValidationResult {
  ok: boolean;
  data: ClientEnv;
  issues: string[];
}

export function validateClientEnv(raw: Record<string, unknown>): EnvValidationResult {
  const parsed = clientEnvSchema.safeParse(raw);
  if (parsed.success) {
    return {
      ok: true,
      data: parsed.data,
      issues: [],
    };
  }

  return {
    ok: false,
    data: {
      MODE: typeof raw.MODE === 'string' ? raw.MODE : 'development',
    },
    issues: parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`,
    ),
  };
}

export const clientEnvResult = validateClientEnv(
  import.meta.env as unknown as Record<string, unknown>,
);
