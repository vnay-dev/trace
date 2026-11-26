/** Minimal request-body shape used by Trace (Chrome webRequest-compatible). */
export interface TraceUploadData {
  bytes?: ArrayBuffer
  file?: string
}

export interface TraceRequestBody {
  error?: string
  formData?: { [key: string]: (string | ArrayBuffer)[] }
  raw?: TraceUploadData[]
}
