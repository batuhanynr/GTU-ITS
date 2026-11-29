export async function reportError(error: unknown, fallback: string) {
    if (!error || typeof error !== 'object' || !('response' in error)) return fallback;
    const response = error.response;
    if (!response || typeof response !== 'object' || !('data' in response)) return fallback;
    let data: unknown = response.data;
    if (data instanceof Blob) {
        try {
            data = JSON.parse(await data.text());
        } catch {
            return fallback;
        }
    }
    return data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error : fallback;
}
