/**
 * Validação funcional do Ponto Digital instalado no Windows.
 *
 * Complementa o smoke test (healthcheck + UI + banco): instala em uma pasta
 * temporária, abre o aplicativo, exercita a API real (servidores, calendário,
 * geração de PDF, lote com OCR, revisão, auditoria), fecha e reabre para
 * conferir a persistência e grava um relatório com evidências.
 *
 * Uso (na raiz do repositório):
 *   node scripts/desktop/validate-installed.mjs \
 *     --installer dist-installer/Ponto-Digital-Setup-1.0.3.exe \
 *     --out dist-installer/validation
 *
 * Requer apenas Node 22+ no Windows. Não substitui o teste em VM Windows 10.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
function arg(name, fallback = "") {
	const index = args.indexOf(name);
	return index >= 0 ? args[index + 1] : fallback;
}

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const installer = path.resolve(arg("--installer", path.join(repoRoot, "dist-installer", "Ponto-Digital-Setup-1.0.3.exe")));
const outDir = path.resolve(arg("--out", path.join(repoRoot, "dist-installer", "validation")));
const demoDir = path.join(repoRoot, "demo");
const workRoot = path.join(os.tmpdir(), `ponto-validate-${Date.now()}`);
const installDir = path.join(workRoot, "install");
const profileDir = path.join(workRoot, "profile");
const results = [];

function record(check, status, evidence, durationMs = null) {
	results.push({ check, status, evidence, durationMs });
	console.log(`[${status}] ${check}${evidence ? ` — ${evidence}` : ""}`);
}

async function waitFor(predicate, { timeoutMs = 180_000, intervalMs = 500, label = "condição" } = {}) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		const value = await Promise.resolve(predicate()).catch(() => null);
		if (value) return value;
		await new Promise((resolve) => setTimeout(resolve, intervalMs));
	}
	throw new Error(`Tempo esgotado esperando ${label} (${timeoutMs} ms).`);
}

const logFile = path.join(profileDir, "logs", "launcher.log");

function readLog() {
	return existsSync(logFile) ? readFileSync(logFile, "utf8") : "";
}

/** Apaga o log para que a próxima execução comece do zero (sem portas antigas). */
function resetLog() {
	rmSync(logFile, { force: true });
}

/** Porta do backend desta execução (última ocorrência no log). */
function findPort() {
	const matches = [...readLog().matchAll(/Backend pronto na porta (\d+)/g)];
	return matches.length > 0 ? Number(matches.at(-1)[1]) : null;
}

/** Espera a janela Electron confirmar que o React montou (evita fechar cedo demais). */
async function waitForUi() {
	return waitFor(() => /Interface carregada; aplicação montada: 1\./.test(readLog()), {
		label: "interface montada",
		timeoutMs: 180_000,
	});
}

const sessionId = `validate-${Date.now()}`;
// A interface Electron é a dona legítima da trava (single-writer). Para validar
// gravações sem simular um "segundo usuário", lemos a sessão real da janela via
// Chrome DevTools Protocol e usamos a mesma sessão nas chamadas de API.
let activeSessionId = sessionId;
const debugPort = 9333 + Math.floor(Math.random() * 200);

async function api(base, method, route, body, headers = {}) {
	const allHeaders = { "x-demo-session": activeSessionId, ...headers };
	const response = await fetch(`${base}${route}`, {
		method,
		headers: body === undefined ? allHeaders : { "content-type": "application/json", ...allHeaders },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const text = await response.text();
	let json = null;
	try {
		json = text ? JSON.parse(text) : null;
	} catch {
		json = null;
	}
	return { status: response.status, json, text, headers: response.headers };
}

/** Lê `digep-session-id` (sessionStorage) da janela Electron via CDP. */
async function readUiSessionId() {
	const deadline = Date.now() + 60_000;
	let target = null;
	while (Date.now() < deadline) {
		try {
			const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
			target = list.find((item) => item.type === "page" && /^http:\/\/127\.0\.0\.1:\d+\//.test(item.url));
			if (target) break;
		} catch {
			// still starting
		}
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	if (!target) throw new Error("Não foi possível localizar a janela da interface via CDP.");
	return new Promise((resolve, reject) => {
		const socket = new WebSocket(target.webSocketDebuggerUrl);
		const timer = setTimeout(() => {
			socket.close();
			reject(new Error("Tempo esgotado lendo a sessão da interface via CDP."));
		}, 30_000);
		socket.addEventListener("open", () => {
			socket.send(JSON.stringify({
				id: 1,
				method: "Runtime.evaluate",
				params: { expression: "sessionStorage.getItem('digep-session-id')", returnByValue: true },
			}));
		});
		socket.addEventListener("message", (event) => {
			let message = null;
			try {
				message = JSON.parse(typeof event.data === "string" ? event.data : String(event.data));
			} catch {
				return;
			}
			if (message.id !== 1) return;
			clearTimeout(timer);
			socket.close();
			const value = message.result?.result?.value;
			if (typeof value === "string" && value.length >= 12) resolve(value);
			else reject(new Error(`Sessão da interface inválida via CDP: ${JSON.stringify(message.result)}`));
		});
		socket.addEventListener("error", (event) => {
			clearTimeout(timer);
			reject(new Error(`Falha no CDP: ${event.message ?? "erro de WebSocket"}`));
		});
	});
}

/** Toma/renova o lease de edição exigido por toda gravação (cabeçalho x-demo-session). */
async function acquireLease(base) {
	const response = await api(base, "POST", "/api/lock/heartbeat", { sessionId: activeSessionId });
	return { status: response.status, json: response.json };
}

async function upload(base, route, files) {
	const form = new FormData();
	for (const file of files) {
		form.append("files", new Blob([readFileSync(file)], { type: "application/pdf" }), path.basename(file));
	}
	form.append("fallbackCompetency", "2027-02");
	const response = await fetch(`${base}${route}`, {
		method: "POST",
		headers: { "x-demo-session": activeSessionId },
		body: form,
	});
	const text = await response.text();
	let json = null;
	try {
		json = JSON.parse(text);
	} catch {
		json = null;
	}
	return { status: response.status, json, text };
}

let currentApp = null;

function startApp(label) {
	const exe = path.join(installDir, "Ponto Digital.exe");
	if (!existsSync(exe)) throw new Error(`Executável ausente: ${exe}`);
	const child = spawn(exe, [`--remote-debugging-port=${debugPort}`], {
		env: { ...process.env, PONTO_DESKTOP_HOME: profileDir },
		stdio: "ignore",
		windowsHide: false,
	});
	child.on("error", (error) => console.error(`[app:${label}] ${error.message}`));
	currentApp = child;
	return child;
}

function stopApp(child, label) {
	if (!child || child.exitCode !== null) return Promise.resolve({ graceful: true, code: child?.exitCode ?? 0 });
	return new Promise((resolve) => {
		let settled = false;
		const finish = (graceful, code) => {
			if (settled) return;
			settled = true;
			resolve({ graceful, code });
		};
		child.once("exit", (code) => finish(true, code ?? 0));
		// taskkill sem /F envia WM_CLOSE: fecha a janela e o backend graciosamente.
		spawnSync("taskkill", ["/PID", String(child.pid)], { windowsHide: true });
		setTimeout(() => {
			if (settled) return;
			spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true });
			finish(false, -1);
		}, 30_000);
	});
}

async function main() {
	if (process.platform !== "win32") throw new Error("Este teste roda apenas no Windows.");
	if (!existsSync(installer)) throw new Error(`Instalador não encontrado: ${installer}`);
	mkdirSync(outDir, { recursive: true });
	mkdirSync(profileDir, { recursive: true });

	// 1) Instalação silenciosa em pasta temporária.
	let started = Date.now();
	const installerRun = spawnSync(installer, ["/S", `/D=${installDir}`], { windowsHide: true, timeout: 300_000 });
	const installMs = Date.now() - started;
	if (installerRun.status !== 0) throw new Error(`Instalador terminou com código ${installerRun.status}.`);
	const exe = path.join(installDir, "Ponto Digital.exe");
	record("Instalação silenciosa (por usuário)", existsSync(exe) ? "APROVADO" : "FALHOU", `exit ${installerRun.status}; ${exe}`, installMs);
	if (!existsSync(exe)) throw new Error("Executável não foi instalado.");

	// 2) Primeira abertura: backend sobe sozinho e interface carrega.
	started = Date.now();
	resetLog();
	let app = startApp("run1");
	const port = await waitFor(() => findPort(), { label: "backend na porta", timeoutMs: 240_000 });
	const base = `http://127.0.0.1:${port}`;
	await waitFor(async () => (await api(base, "GET", "/api/healthz")).json?.status === "ok", { label: "healthz" });
	await waitForUi();
	record("Backend inicia automaticamente", "APROVADO", `porta ${port}`, Date.now() - started);

	// UI montada: a janela real é Electron; aqui confirmamos que a interface
	// compilada é servida e que o HTML referencia o bundle React.
	const html = await (await fetch(`${base}/`)).text();
	const uiOk = /<div id="root">/.test(html) && /assets\/index-.*\.js/.test(html);
	record("Interface servida pelo backend", uiOk ? "APROVADO" : "FALHOU", uiOk ? "index.html com root + bundle" : html.slice(0, 160));

	// Toda gravação exige o lease de edição (cabeçalho x-demo-session). A janela
	// Electron é a dona da trava; reutilizamos a sessão dela via CDP.
	try {
		activeSessionId = await readUiSessionId();
		record("Sessão da interface (CDP)", "APROVADO", activeSessionId.slice(0, 12) + "…");
	} catch (error) {
		record("Sessão da interface (CDP)", "FALHOU", error instanceof Error ? error.message : String(error));
	}
	const lease = await acquireLease(base);
	record("Obter trava de edição", lease.status === 200 && lease.json?.heldByThisClient ? "APROVADO" : "FALHOU", `HTTP ${lease.status}; heldByThisClient=${lease.json?.heldByThisClient}`);

	// 3) API: estado inicial vazio.
	const dashboard = await api(base, "GET", "/api/dashboard");
	record("Dashboard responde", dashboard.status === 200 ? "APROVADO" : "FALHOU", `HTTP ${dashboard.status}`);

	// 4) Cadastro de servidor.
	const employeeBody = {
		name: "Ana Beatriz Demonstração",
		matricula: "DEMO0001",
		cpf: "",
		email: "",
		cargo: "Professora",
		carga_horaria: 40,
		acumula: false,
	};
	const created = await api(base, "POST", "/api/employees", employeeBody);
	record("Cadastrar servidor", created.status === 201 || created.status === 200 ? "APROVADO" : "FALHOU", `HTTP ${created.status} id=${created.json?.id}`);
	const employeeId = created.json?.id;
	const listed = await api(base, "GET", `/api/employees?q=DEMO0001`);
	const listRows = listed.json?.items ?? listed.json?.data ?? (Array.isArray(listed.json) ? listed.json : []);
	record("Consultar servidor cadastrado", listRows.some((row) => row.matricula === "DEMO0001") ? "APROVADO" : "FALHOU", `HTTP ${listed.status}; ${listRows.length} resultado(s)`);

	// 5) Calendário.
	const calendar = await api(base, "POST", "/api/calendar", { date: "2027-02-08", type: "ponto_facultativo", description: "Carnaval" });
	record("Cadastrar data no calendário", calendar.status === 201 || calendar.status === 200 ? "APROVADO" : "FALHOU", `HTTP ${calendar.status}`);

	// 6) Gerar folha em PDF.
	if (employeeId) {
		const pdf = await fetch(`${base}/api/timesheets/generate?employeeId=${employeeId}&competency=2027-02`);
		const bytes = Buffer.from(await pdf.arrayBuffer());
		const isPdf = bytes.subarray(0, 5).toString() === "%PDF-";
		mkdirSync(path.join(outDir, "evidence"), { recursive: true });
		writeFileSync(path.join(outDir, "evidence", "folha-gerada-2027-02.pdf"), bytes);
		record("Gerar folha em PDF", isPdf && bytes.length > 2000 ? "APROVADO" : "FALHOU", `${bytes.length} bytes`);
	}

	// 7) Lote de PDFs (texto + digitalizado/OCR).
	const batchFiles = [
		path.join(demoDir, "folhas-pdf", "Ana_Beatriz_Demonstracao-2027-02.pdf"),
		path.join(demoDir, "folhas-pdf", "Bruno_Carvalho_Exemplo-2027-02.pdf"),
		path.join(demoDir, "folhas-pdf", "Carla_Dias_Ficticia-2027-02.pdf"),
		path.join(demoDir, "folha-digitalizada-DEMO0004-2027-02.pdf"),
	];
	for (const file of batchFiles) if (!existsSync(file)) throw new Error(`PDF de demonstração ausente: ${file}`);
	started = Date.now();
	const preview = await upload(base, "/api/batches/preview", batchFiles);
	const ocrEntry = preview.json?.entries?.find((entry) => entry.ocrApplied);
	record(
		"Analisar lote (texto + OCR)",
		preview.status === 200 && preview.json?.entries?.length >= 4 ? "APROVADO" : "FALHOU",
		`HTTP ${preview.status}; entradas ${preview.json?.entries?.length ?? 0}; OCR ${ocrEntry ? `sim (${ocrEntry.confidence}%)` : "não"}; erros ${preview.json?.errors?.length ?? "?"}`,
		Date.now() - started,
	);

	const archived = await upload(base, "/api/batches", batchFiles);
	record(
		"Arquivar lote",
		archived.status === 201 || archived.status === 409 ? "APROVADO" : "FALHOU",
		`HTTP ${archived.status}; criados ${archived.json?.created ?? "-"}; ignorados ${archived.json?.skipped ?? "-"}`,
	);

	const sheets = await api(base, "GET", "/api/timesheets?competency=2027-02&limit=100");
	const sheetRows = sheets.json?.data ?? sheets.json?.items ?? [];
	record("Consultar folhas da competência", sheetRows.length >= 4 ? "APROVADO" : "FALHOU", `HTTP ${sheets.status}; ${sheetRows.length} folha(s)`);

	// 8) Conferência de uma folha.
	const reviewTarget = sheetRows.find((row) => row.status === "revisao") ?? sheetRows[0];
	if (reviewTarget) {
		const reviewed = await api(base, "PATCH", `/api/timesheets/${reviewTarget.id}/review`, {
			action: "confirm",
			name: reviewTarget.name,
			matricula: reviewTarget.matricula,
			competency: reviewTarget.competencia ?? reviewTarget.competency ?? "2027-02",
		});
		record("Confirmar folha (revisão)", reviewed.status === 200 ? "APROVADO" : "FALHOU", `HTTP ${reviewed.status}`);
	}

	// 9) Auditoria.
	const audit = await api(base, "GET", "/api/audit?limit=50");
	const auditRows = audit.json?.data ?? audit.json?.items ?? [];
	record("Registrar auditoria", audit.status === 200 && auditRows.length > 0 ? "APROVADO" : "FALHOU", `HTTP ${audit.status}; ${auditRows.length} evento(s)`);

	// 10) Diagnóstico do OCR (modelos embutidos).
	const ocr = await api(base, "GET", "/api/ocr-diagnostico");
	record("Diagnóstico do OCR", ocr.status === 200 ? "APROVADO" : "FALHOU", `HTTP ${ocr.status}; ${JSON.stringify(ocr.json).slice(0, 120)}`);

	// 11) Fechamento gracioso.
	started = Date.now();
	const close1 = await stopApp(app, "run1");
	const graceful1 = close1.graceful && /Ponto Digital encerrado/.test(readLog());
	record("Fechar aplicativo (encerramento gracioso)", graceful1 ? "APROVADO" : "FALHOU", `exit ${close1.code}`, Date.now() - started);

	// 12) Reabrir e conferir persistência.
	started = Date.now();
	resetLog();
	app = startApp("run2");
	const port2 = await waitFor(() => findPort(), { label: "backend na segunda abertura", timeoutMs: 180_000 });
	const base2 = `http://127.0.0.1:${port2}`;
	await waitFor(async () => (await api(base2, "GET", "/api/healthz")).json?.status === "ok", { label: "healthz (2)" });
	await waitForUi();
	const employees2 = await api(base2, "GET", "/api/employees?q=DEMO0001");
	const rows2 = employees2.json?.items ?? employees2.json?.data ?? (Array.isArray(employees2.json) ? employees2.json : []);
	const sheets2 = await api(base2, "GET", "/api/timesheets?competency=2027-02&limit=100");
	const sheetRows2 = sheets2.json?.data ?? sheets2.json?.items ?? [];
	const persisted = rows2.some((row) => row.matricula === "DEMO0001") && sheetRows2.length >= sheetRows.length;
	record("Persistência após fechar e reabrir", persisted ? "APROVADO" : "FALHOU", `servidor=${rows2.length}; folhas=${sheetRows2.length}`, Date.now() - started);

	const close2 = await stopApp(app, "run2");
	record("Segundo encerramento gracioso", close2.graceful ? "APROVADO" : "FALHOU", `exit ${close2.code}`);

	// 13) Evidências de armazenamento.
	const dataDir = path.join(profileDir, "data");
	const hasDatabase = existsSync(path.join(dataDir, "banco"));
	record("Banco local (PGlite) criado", hasDatabase ? "APROVADO" : "FALHOU", path.join(dataDir, "banco"));
	record("Pasta de dados criada", existsSync(dataDir) ? "APROVADO" : "FALHOU", dataDir);
	const files = [];
	const walk = (dir) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.name.endsWith(".pdf")) files.push(full);
		}
	};
	if (existsSync(dataDir)) walk(dataDir);
	record("PDFs arquivados no padrão", files.length > 0 ? "APROVADO" : "FALHOU", files.slice(0, 5).map((file) => path.relative(dataDir, file)).join(", "));
}

main()
	.catch((error) => {
		record("Execução", "FALHOU", error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	})
	.finally(() => {
	const passed = results.filter((item) => item.status === "APROVADO").length;
	const failed = results.filter((item) => item.status === "FALHOU").length;
	const summary = {
		generatedAt: new Date().toISOString(),
		host: `${os.type()} ${os.release()} ${os.arch()}`,
		hostIsWindows10: os.release().startsWith("10.0") && Number(os.release().split(".")[2]) < 22000,
		installer,
		installerSha256: existsSync(installer) ? createHash("sha256").update(readFileSync(installer)).digest("hex") : null,
		passed,
		failed,
		results,
	};
	mkdirSync(outDir, { recursive: true });
	writeFileSync(path.join(outDir, "validation.json"), JSON.stringify(summary, null, 2));
	const md = [
		"# Validação funcional — Ponto Digital instalado",
		"",
		`- **Data:** ${new Date().toLocaleString("pt-BR")}`,
		`- **Máquina:** ${summary.host}`,
		`- **Windows 10 (build < 22000)?** ${summary.hostIsWindows10 ? "sim" : "NÃO (host não é Windows 10 — teste em VM continua obrigatório)"}`,
		`- **Instalador:** ${installer}`,
		`- **SHA-256:** ${summary.installerSha256}`,
		`- **Resultado:** ${passed} aprovado(s), ${failed} falha(s)`,
		"",
		"| Verificação | Resultado | Evidência |",
		"| --- | --- | --- |",
		...results.map((item) => `| ${item.check} | ${item.status} | ${String(item.evidence).replaceAll("|", "\\|")} |`),
		"",
	].join("\n");
	writeFileSync(path.join(outDir, "validation.md"), md);
	console.log(`\nRelatório: ${path.join(outDir, "validation.md")}`);
	if (currentApp && currentApp.exitCode === null) {
		spawnSync("taskkill", ["/PID", String(currentApp.pid), "/T", "/F"], { windowsHide: true });
	}
	for (const dir of [installDir, profileDir, workRoot]) {
		try {
			rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
		} catch (error) {
			console.warn(`Não foi possível remover ${dir}: ${error.message}`);
		}
	}
	});
