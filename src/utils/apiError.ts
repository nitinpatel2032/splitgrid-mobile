interface ApiErrorShape {
  message?: string;
  response?: { data?: { error?: string } };
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  const candidate = error as ApiErrorShape | null | undefined;
  return candidate?.response?.data?.error || candidate?.message || fallback;
}
