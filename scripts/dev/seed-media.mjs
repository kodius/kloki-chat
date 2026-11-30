/**
 * Sends messages with pictures, a video and links that the server previews
 * to the DM-with-yourself of a DEV chat account.
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-media.mjs [video.mp4]
 *
 * The pictures are drawn here (plain colored PNGs of different shapes). Pass
 * a small video file to have one uploaded too. Only that DM is written to.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { deflateSync } from "node:zlib";

import { form, signIn } from "./sign-in.mjs";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buffer) => {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
/** A PNG with a diagonal gradient from `from` to `to`, and a grid to zoom into. */
const png = (width, height, from, to) => {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      const t = (x / width + y / height) / 2;
      const line = x % 100 === 0 || y % 100 === 0;
      for (let i = 0; i < 3; i++) {
        raw[row + 1 + x * 3 + i] = line
          ? 255
          : Math.round(from[i] + (to[i] - from[i]) * t);
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const main = async () => {
  const { realm, userId, auth } = await signIn();

  const upload = async (name, type, data) => {
    const body = new FormData();
    body.append("file", new Blob([data], { type }), name);
    const result = await fetch(`${realm}/api/v1/user_uploads`, {
      method: "POST",
      headers: { Authorization: auth },
      body,
    }).then((r) => r.json());
    if (!result.url) throw new Error(JSON.stringify(result));
    return `[${name}](${result.url})`;
  };
  const send = async (content) => {
    const response = await fetch(`${realm}/api/v1/messages`, {
      method: "POST",
      headers: { ...form, Authorization: auth },
      body: new URLSearchParams({
        type: "direct",
        to: JSON.stringify([userId]),
        content,
      }),
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }
  };

  const wide = await upload(
    "siroka.png",
    "image/png",
    png(1600, 900, [79, 70, 229], [16, 185, 129]),
  );
  const tall = await upload(
    "visoka.png",
    "image/png",
    png(600, 1400, [244, 63, 94], [251, 191, 36]),
  );
  const square = await upload(
    "kvadrat.png",
    "image/png",
    png(800, 800, [14, 165, 233], [168, 85, 247]),
  );
  const text = await upload(
    "biljeska.txt",
    "text/plain",
    Buffer.from("Bilješka za test privremenog URL-a.\n"),
  );

  await send(`Jedna široka slika: ${wide}`);
  await send(`Jedna visoka slika: ${tall}`);
  await send(`Tri slike zaredom:\n${wide}\n${tall}\n${square}`);
  await send(`Datoteka koja nije slika: ${text}`);
  await send("Video na YouTubeu: https://www.youtube.com/watch?v=aqz-KE-bpKQ");
  await send("Pregled stranice: https://zulip.com/");
  if (process.argv[2]) {
    const video = await upload(
      basename(process.argv[2]),
      "video/mp4",
      readFileSync(process.argv[2]),
    );
    await send(`Video: ${video}`);
  }
  console.log(`Sent to the DM with yourself on ${realm}.`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
