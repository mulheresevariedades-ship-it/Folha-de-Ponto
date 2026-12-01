import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import express from "express";
import type { Server } from "node:http";
import { accessKeyGuard, corsPolicy } from "./access-control";

function startApp(env: NodeJS.ProcessEnv): Promise<{ server: Server; url: string }> {
	const app = express();
	app.use(corsPolicy(env));
	app.use("/api", accessKeyGuard(env), (_req, res) => {
		res.json({ ok: true });
	});
	return new Promise((resolve) => {
		const server = app.listen(0, "127.0.0.1", () => {
			const { port } = server.address() as AddressInfo;
			resolve({ server, url: `http://127.0.0.1:${port}` });
		});
	});
}

const basic = (secret: string) => `Basic ${Buffer.from(`qualquer:${secret}`).toString("base64")}`;

describe("accessKeyGuard", () => {
	let open: { server: Server; url: string };
	let guarded: { server: Server; url: string };

	before(async () => {
		open = await startApp({});
		guarded = await startApp({ PONTO_ACCESS_KEY: "chave-secreta" });
	});
	after(() => {
		open.server.close();
		guarded.server.close();
	});

	it("não exige nada quando PONTO_ACCESS_KEY não está definida", async () => {
		assert.equal((await fetch(`${open.url}/api/employees`)).status, 200);
	});

	it("recusa sem chave e pede Basic ao navegador", async () => {
		const response = await fetch(`${guarded.url}/api/employees`);
		assert.equal(response.status, 401);
		assert.match(response.headers.get("www-authenticate") ?? "", /^Basic /);
	});

	it("recusa chave errada e aceita a certa", async () => {
		const wrong = await fetch(`${guarded.url}/api/employees`, { headers: { authorization: basic("errada") } });
		assert.equal(wrong.status, 401);
		const right = await fetch(`${guarded.url}/api/employees`, { headers: { authorization: basic("chave-secreta") } });
		assert.equal(right.status, 200);
	});

	it("deixa o health check livre", async () => {
		assert.equal((await fetch(`${guarded.url}/api/healthz`)).status, 200);
	});
});

describe("corsPolicy", () => {
	let open: { server: Server; url: string };
	let allowed: { server: Server; url: string };

	before(async () => {
		open = await startApp({});
		allowed = await startApp({ CORS_ORIGINS: "https://permitido.exemplo" });
	});
	after(() => {
		open.server.close();
		allowed.server.close();
	});

	it("não libera outras origens por padrão", async () => {
		const response = await fetch(`${open.url}/api/x`, { headers: { origin: "https://outro.exemplo" } });
		assert.equal(response.headers.get("access-control-allow-origin"), null);
	});

	it("libera apenas as origens listadas em CORS_ORIGINS", async () => {
		const ok = await fetch(`${allowed.url}/api/x`, { headers: { origin: "https://permitido.exemplo" } });
		assert.equal(ok.headers.get("access-control-allow-origin"), "https://permitido.exemplo");
		const other = await fetch(`${allowed.url}/api/x`, { headers: { origin: "https://outro.exemplo" } });
		assert.equal(other.headers.get("access-control-allow-origin"), null);
	});
});
