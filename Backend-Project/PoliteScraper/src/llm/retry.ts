
const BASE_DELAY_MS = 1000;
export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function shouldRetry(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    const apiError = error as {
        status?: number;
        name?: string;
    };

    if (apiError.status === 429) {
        return true;
    }

    if (
        typeof apiError.status === "number" &&
        apiError.status >= 500 &&
        apiError.status <= 599
    ) {
        return true;
    }

    return apiError.name === "APIConnectionTimeoutError";
}

export function getRetryDelay(retryCount: number):number{
    const exponentialDelay = BASE_DELAY_MS * 2 **(retryCount-1);
    const jitter = Math.random() * 200;
    
    return exponentialDelay + jitter
}
export function getRetryAfterMs(error: unknown): number | null {
    if(typeof error !== "object" || error === null){
        return null
    }
    const apiError = error as {
        headers?: Headers
    }
    const retryAfter = apiError.headers?.get("retry-after");

    if(!retryAfter){
        return null;
    }

    const seconds = Number(retryAfter)

    if(Number.isFinite(seconds) && seconds >=0){
        return seconds * 1000;
    }

    const retryDate = Date.parse(retryAfter)

    if(!Number.isNaN(retryDate)){
        return Math.max(0,retryDate-Date.now())
    }
    return null;
}

export async function withRetry<T>(
    operation:() => Promise<T>,
    maxRetries: number
): Promise<T>{
    for (let attempt = 0; attempt<=maxRetries;attempt++){
        try{
            return await operation()
        }catch(error){
            if(attempt === maxRetries || !shouldRetry(error)){
                throw error
            }
            const retryCount = attempt+1
            const delay = getRetryAfterMs(error) ?? getRetryDelay(retryCount)

            await sleep(delay)
        }
    }
    throw new Error("LLM request failed after maximum retries")
}