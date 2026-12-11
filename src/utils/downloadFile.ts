export interface DownloadResult {
  ok: boolean;
  filename: string;
  sizeBytes?: number;
  objectUrl?: string;
  error?: string;
}

export async function downloadServerFile(url: string, filename: string): Promise<DownloadResult> {
  try {
    const response = await fetch(url, { method: 'GET' });
    if (!response.ok) {
      throw new Error(`Download failed (${response.status})`);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    return {
      ok: true,
      filename,
      sizeBytes: blob.size,
      objectUrl,
    };
  } catch (err) {
    return {
      ok: false,
      filename,
      error: err instanceof Error ? err.message : 'Unable to download file.',
    };
  }
}
