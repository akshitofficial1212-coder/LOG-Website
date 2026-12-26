/**
 * Content Studio dubbing — dub a short LOG recap video into the family's language.
 *
 *   SARVAM_API_KEY=... npx tsx scripts/dub-recap.ts path/to/recap.mp4 ta-IN
 *
 * One dubbing job covers every target language. The API is asynchronous:
 * create -> upload the media to the signed URL -> start -> poll -> read exports.
 */
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.sarvam.ai';
const KEY = process.env.SARVAM_API_KEY?.trim();
const POLL_MS = 5000;
const MAX_WAIT_MS = 15 * 60 * 1000;

const TARGETS = new Set([
  'en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN',
  'or-IN', 'pa-IN', 'ta-IN', 'te-IN', 'as-IN',
]);

function die(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const [filePath, target] = process.argv.slice(2);
  if (!KEY) die('Set SARVAM_API_KEY first (one key covers every Sarvam product).');
  if (!filePath) die('Usage: npx tsx scripts/dub-recap.ts <video-or-audio-file> [ta-IN]');
  const lang = target ?? 'en-IN';
  if (!TARGETS.has(lang)) die(`Unsupported target language "${lang}". Use one of: ${[...TARGETS].join(', ')}`);
  if (!fs.existsSync(filePath)) die(`File not found: ${filePath}`);

  const bytes = fs.readFileSync(filePath);
  const isVideo = /\.(mp4|mov|webm|mkv)$/i.test(filePath);
  const contentType = isVideo ? 'video/mp4' : 'audio/wav';

  console.log(`Creating a dubbing job for ${path.basename(filePath)} -> ${lang} ...`);
  const created = await fetch(`${API}/dubbing/jobs`, {
    method: 'POST',
    headers: { 'api-subscription-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      src_lang: 'auto',
      target_langs: [lang],
      export_options: ['audio', 'srt'],
      job_name: path.basename(filePath),
      voice_cloning: false,
    }),
  });
  const createdBody = await created.text();
  if (!created.ok) die(`Create failed (${created.status}): ${createdBody.slice(0, 300)}`);
  const job = JSON.parse(createdBody) as { data?: { job_id?: string; upload_url?: string | null } };
  const jobId = job.data?.job_id;
  const uploadUrl = job.data?.upload_url;
  if (!jobId || !uploadUrl) die(`No job id or upload url in the response: ${createdBody.slice(0, 300)}`);

  console.log('Uploading the media ...');
  const upload = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'x-ms-blob-type': 'BlockBlob' },
    body: bytes,
  });
  if (!upload.ok) die(`Upload failed (${upload.status}): ${(await upload.text()).slice(0, 300)}`);

  const started = await fetch(`${API}/dubbing/jobs/${encodeURIComponent(jobId)}/start`, {
    method: 'POST',
    headers: { 'api-subscription-key': KEY },
  });
  if (!started.ok) die(`Start failed (${started.status}): ${(await started.text()).slice(0, 300)}`);

  const deadline = Date.now() + MAX_WAIT_MS;
  let status = 'queued';
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    const live = await fetch(`${API}/dubbing/jobs/${encodeURIComponent(jobId)}/live-status`, {
      headers: { 'api-subscription-key': KEY },
    });
    const liveBody = await live.text();
    if (!live.ok) die(`Status failed (${live.status}): ${liveBody.slice(0, 300)}`);
    const liveJson = JSON.parse(liveBody) as { status?: string; progress?: number; current_step_label?: string };
    status = liveJson.status ?? status;
    console.log(`  ${status}${typeof liveJson.progress === 'number' ? ` ${liveJson.progress}%` : ''}${liveJson.current_step_label ? ` — ${liveJson.current_step_label}` : ''}`);
    if (status === 'completed' || status === 'failed') break;
  }
  if (status !== 'completed') die(`Dubbing did not finish (last status: ${status}).`);

  const exportsRes = await fetch(`${API}/dubbing/jobs/${encodeURIComponent(jobId)}/export-status`, {
    headers: { 'api-subscription-key': KEY },
  });
  const exportsBody = await exportsRes.text();
  if (!exportsRes.ok) die(`Export status failed (${exportsRes.status}): ${exportsBody.slice(0, 300)}`);
  console.log('\nDownloads:');
  console.log(exportsBody);
}

main().catch((err) => die(err instanceof Error ? err.message : String(err)));
