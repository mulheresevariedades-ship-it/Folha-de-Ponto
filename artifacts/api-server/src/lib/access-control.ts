import { timingSafeEqual } from "node:crypto";
import cors from "cors";
import type { RequestHandler } from "express";

/**
 * O sistema não tem login (requisito 5.2): na rede interna, quem abre a
 * página usa o sistema. Quando a API fica exposta na internet (Vercel, por
 * exemplo), isso deixaria CPF, folhas e o SMTP abertos para qualquer um.
 *
 * `PONTO_ACCESS_KEY`, quando definida, exige uma chave compartilhada via HTTP
 * Basic (qualquer usuário, a chave como senha). O navegador pede a chave uma
 * vez e a guarda; o conector do Power Apps aceita "Autenticação básica".
 * Sem a variável, nada muda — o modo portátil e o instalador seguem abertos.
 */
export function accessKeyGuard(env: NodeJS.ProcessEnv = process.env): RequestHandler {
	const key = env.PONTO_ACCESS_KEY?.trim();
	if (!key) return (_req, _res, next) => next();
	const expected = Buffer.from(key);

	return (req, res, next) => {
		// O health check fica livre para monitoramento da plataforma.
		if (req.path === "/healthz") return next();
		const header = req.header("authorization") ?? "";
		const match = /^Basic\s+(.+)$/i.exec(header);
		if (match) {
			const decoded = Buffer.from(match[1], "base64").toString("utf8");
			const password = Buffer.from(decoded.slice(decoded.indexOf(":") + 1));
			if (password.length === expected.length && timingSafeEqual(password, expected)) return next();
		}
		res.setHeader("WWW-Authenticate", 'Basic realm="Ponto Digital", charset="UTF-8"');
		res.status(401).json({ message: "Chave de acesso necessária." });
	};
}

/**
 * A interface é servida pela mesma origem da API em todos os modos (Vite com
 * proxy, portátil, instalador e Vercel), então o CORS fica desligado por
 * padrão. `CORS_ORIGINS` (lista separada por vírgula) libera origens extras.
 */
export function corsPolicy(env: NodeJS.ProcessEnv = process.env): RequestHandler {
	const origins = (env.CORS_ORIGINS ?? "")
		.split(",")
		.map((origin) => origin.trim())
		.filter(Boolean);
	if (origins.length === 0) return (_req, _res, next) => next();
	return cors({ origin: origins });
}
