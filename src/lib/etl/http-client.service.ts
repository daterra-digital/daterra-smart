export interface ResilienciaConfig {
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 500;

function isRecoverableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Executa um pedido HTTP via `fetch` nativo com política de *retries*
 * e *exponential backoff* para respostas recuperáveis (429 e >= 500) ou falhas de rede.
 */
export async function fetchComResiliencia(
  url: string,
  opcoes?: RequestInit,
  config?: ResilienciaConfig,
): Promise<Response> {
  const maxRetries = config?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = config?.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, opcoes);
      if (response.ok) {
        return response;
      }

      if (!isRecoverableStatus(response.status)) {
        throw new Error(
          `Erro HTTP não recuperável (${response.status} ${response.statusText}) em ${url}`,
        );
      }

      lastError = new Error(
        `Erro HTTP recuperável (${response.status} ${response.statusText}) em ${url}`,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith('Erro HTTP não recuperável')
      ) {
        throw error;
      }
      lastError = error;
    }

    if (attempt < maxRetries) {
      const delayMs = baseDelayMs * 2 ** attempt;
      await sleep(delayMs);
    }
  }

  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Falha após ${maxRetries} tentativas de retry em ${url}: ${reason}`,
  );
}
