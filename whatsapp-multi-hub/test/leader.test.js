// Une seule copie active (hébergeur qui redémarre l'application) et attente côté client.
import assert from "node:assert/strict";
import { test } from "node:test";
import { io as connectClient } from "socket.io-client";
import { createApp } from "../src/app.js";
import { createLeader } from "../src/leader.js";
import { SessionManager } from "../src/whatsapp/SessionManager.js";
import { silentLogger, tempConfig } from "./helpers.js";

test("une seule copie se connecte à WhatsApp ; l'autre prend le relais à son arrêt", async () => {
  const { dataDir } = tempConfig();
  const started = [];
  const first = createLeader({ dataDir, logger: silentLogger, pid: process.pid });
  // Deuxième copie : un autre processus bien vivant (le parent des tests).
  const second = createLeader({ dataDir, logger: silentLogger, pid: process.ppid });
  await first.whenLeader(() => started.push("première"));
  await second.whenLeader(() => started.push("deuxième"));
  assert.deepEqual(started, ["première"]);
  assert.equal(first.isLeader(), true);
  assert.equal(second.isLeader(), false);

  first.release(); // la première copie s'arrête
  await new Promise((r) => setTimeout(r, 3500));
  assert.deepEqual(started, ["première", "deuxième"]);
  assert.equal(second.isLeader(), true);
  second.release();
});

test("copie en attente : l'API et le temps réel font patienter, /api/health répond", async () => {
  const config = tempConfig();
  const manager = new SessionManager({ config, logger: silentLogger });
  const { server, io } = createApp({ config, manager, logger: silentLogger, isLeader: () => false });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const res = await fetch(`${base}/api/sessions`, { headers: { Authorization: `Bearer ${config.apiToken}` } });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("retry-after"), "3");
    assert.equal((await res.json()).error.code, "starting");
    assert.equal((await fetch(`${base}/api/health`)).status, 200, "le réveil automatique fonctionne toujours");
    assert.equal((await fetch(`${base}/`)).status, 200, "l'application elle-même s'affiche");
    const socket = connectClient(base, { auth: { token: config.apiToken }, reconnection: false });
    const err = await new Promise((resolve) => socket.on("connect_error", resolve));
    assert.equal(err.message, "starting");
    socket.close();
  } finally {
    io.close();
    server.close();
  }
});
