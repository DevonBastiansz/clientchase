import { createHash, createHmac } from "node:crypto";

export type StorageBackend = "postgres" | "s3";

export type StoredObject = {
  backend: StorageBackend;
  key: string | null;
  content: Buffer;
};

function env(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function storageBackend(): StorageBackend {
  if (env("S3_BUCKET") && env("S3_ACCESS_KEY_ID") && env("S3_SECRET_ACCESS_KEY") && env("S3_REGION")) {
    return "s3";
  }
  return "postgres";
}

function s3Config() {
  return {
    bucket: env("S3_BUCKET"),
    accessKey: env("S3_ACCESS_KEY_ID"),
    secretKey: env("S3_SECRET_ACCESS_KEY"),
    region: env("S3_REGION"),
    endpoint: env("S3_ENDPOINT"),
  };
}

function hashHex(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}

function signingKey(secret: string, date: string, region: string): Buffer {
  const kDate = hmac(`AWS4${secret}`, date);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

async function s3Request(method: "PUT" | "GET" | "DELETE", key: string, body?: Buffer): Promise<Response> {
  const config = s3Config();
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const endpoint = config.endpoint || `https://s3.${config.region}.amazonaws.com`;
  const url = new URL(`${endpoint.replace(/\/$/, "")}/${config.bucket}/${key}`);
  const payloadHash = hashHex(body ?? "");
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map((name) => `${name}:${headers[name]}\n`)
    .join("");
  const canonical = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, hashHex(canonical)].join("\n");
  const signature = createHmac("sha256", signingKey(config.secretKey, dateStamp, config.region))
    .update(stringToSign)
    .digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return fetch(url, { method, headers, body: body ? new Uint8Array(body) : undefined });
}

export async function storeUpload(input: {
  workspaceId: string;
  uploadId: string;
  content: Buffer;
}): Promise<StoredObject> {
  if (storageBackend() === "postgres") {
    return { backend: "postgres", key: null, content: input.content };
  }
  const key = `${input.workspaceId}/${input.uploadId}`;
  const response = await s3Request("PUT", key, input.content);
  if (!response.ok) {
    throw new Error(`Object storage rejected the upload (${response.status}).`);
  }
  return { backend: "s3", key, content: Buffer.alloc(0) };
}

export async function readUpload(input: {
  backend: string | null;
  key: string | null;
  content: Buffer | Uint8Array;
}): Promise<Buffer> {
  if (input.backend === "s3" && input.key) {
    const response = await s3Request("GET", input.key);
    if (!response.ok) throw new Error("Stored file could not be read.");
    return Buffer.from(await response.arrayBuffer());
  }
  return Buffer.isBuffer(input.content) ? input.content : Buffer.from(input.content);
}

export async function deleteStoredUpload(input: { backend: string | null; key: string | null }): Promise<void> {
  if (input.backend === "s3" && input.key) {
    await s3Request("DELETE", input.key).catch(() => undefined);
  }
}
