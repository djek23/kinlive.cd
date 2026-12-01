import { randomUUID } from "node:crypto";
import { readJson, writeJson } from "./data.server";

export type StreamConfig = {
  accountId: string;
  apiToken: string;
  configuredAt?: string;
};

export type LiveStreamRecord = {
  id: string;
  eventId: string;
  producerId: string;
  providerInputId: string;
  streamKeyEncrypted: string;
  rtmpsUrl: string;
  playbackId: string;
  playbackUrl: string;
  status: "offline" | "live" | "ended" | "error";
  recordingEnabled: boolean;
  requireSignedUrls: boolean;
  startedAt?: string;
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
};

const streamDefaults: StreamConfig = { accountId: "", apiToken: "" };

export function getStreamConfig(): StreamConfig {
  return readJson<StreamConfig>("stream.json", streamDefaults);
}

export function saveStreamConfig(config: StreamConfig) {
  writeJson("stream.json", { ...config, configuredAt: new Date().toISOString() });
}

export function getLiveStreams(): LiveStreamRecord[] {
  return readJson<LiveStreamRecord[]>("lives.json", []);
}

export function saveLiveStreams(streams: LiveStreamRecord[]) {
  writeJson("lives.json", streams);
}

export async function createCloudflareLiveInput(name: string, requireSignedUrls = true) {
  const config = getStreamConfig();
  if (!config.accountId || !config.apiToken) {
    throw new Error("Cloudflare Stream n'est pas configuré.");
  }

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.accountId)}/stream/live_inputs`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        meta: { name },
        recording: { mode: "automatic", requireSignedURLs: requireSignedUrls },
      }),
    }
  );

  const body = await response.json() as {
    success: boolean;
    errors?: Array<{ message?: string }>;
    result?: {
      uid: string;
      rtmps: { url: string; streamKey: string };
      playback?: { hls?: string; dash?: string };
      webRTC?: { url?: string };
    };
  };

  if (!response.ok || !body.success || !body.result) {
    throw new Error(body.errors?.[0]?.message || "Création du Live Input Cloudflare impossible.");
  }

  const result = body.result;
  const playbackUrl = result.playback?.hls || result.playback?.dash || "";
  return {
    id: randomUUID(),
    providerInputId: result.uid,
    rtmpsUrl: result.rtmps.url,
    streamKey: result.rtmps.streamKey,
    playbackId: result.uid,
    playbackUrl,
  };
}

export async function deleteCloudflareLiveInput(providerInputId: string) {
  const config = getStreamConfig();
  if (!config.accountId || !config.apiToken) return;
  await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(config.accountId)}/stream/live_inputs/${encodeURIComponent(providerInputId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${config.apiToken}` },
    }
  );
}
