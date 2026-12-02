/**
 * Runtime do Node embutido no pacote portátil e no instalador.
 *
 * O computador do usuário final não tem Node instalado e não deve precisar
 * instalar. Este módulo copia um `node.exe` oficial para `runtime/node.exe`
 * dentro do pacote, de uma destas fontes, nesta ordem:
 *
 * 1. `--runtime <pasta|node.exe>` ou `NODE_PORTABLE_RUNTIME` (uso manual/CI);
 * 2. cache local do zip já baixado (`node_modules/.cache/node-runtime`);
 * 3. download oficial em nodejs.org (precisa de internet no build, não no uso).
 *
 * O download é feito uma vez e fica em cache; o instalador final não baixa
 * nada. Em redes com proxy/CA corporativa, defina `NODE_EXTRA_CA_CERTS` — ou
 * use a opção 1 para apontar um Node já existente na máquina de build.
 */
import { execFileSync } from "node:child_process";
import {
	closeSync,
	createWriteStream,
	existsSync,
	mkdirSync,
	openSync,
	readFileSync,
	readSync,
	readdirSync,
	rmSync,
	copyFileSync,
	statSync,
} from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";

/** Versão padrão do runtime embutido (mesma linha do `.nvmrc`/engines). */
export const DEFAULT_NODE_RUNTIME_VERSION = "24.12.0";

/** Menor versão aceitável (`import.meta.dirname` exige 20.11+). */
const MIN_MAJOR = 22;

function nodeRuntimeVersion() {
	return process.env.NODE_RUNTIME_VERSION?.trim() || DEFAULT_NODE_RUNTIME_VERSION;
}

export function nodeExecutableIn(source) {
	if (!source) return null;
	const resolved = path.resolve(source);
	if (resolved.endsWith(".exe") || path.basename(resolved) === "node") return resolved;
	const candidate = path.join(resolved, "node.exe");
	return existsSync(candidate) ? candidate : null;
}

function copyRuntimeFiles(sourceExe, targetDir) {
	mkdirSync(targetDir, { recursive: true });
	copyFileSync(sourceExe, path.join(targetDir, "node.exe"));
	// Licença do Node acompanha o runtime redistribuído.
	const license = path.join(path.dirname(sourceExe), "LICENSE");
	if (existsSync(license)) copyFileSync(license, path.join(targetDir, "LICENSE"));
}

function runtimeVersion(exe, expectedVersion = null) {
	if (process.platform !== "win32" && exe.toLowerCase().endsWith(".exe")) {
		return expectedVersion ? `v${expectedVersion}` : null;
	}
	try {
		return execFileSync(exe, ["--version"], { encoding: "utf8", windowsHide: true }).trim();
	} catch {
		return null;
	}
}

function assertUsable(exe, sourceLabel, expectedVersion = null) {
	const reported = runtimeVersion(exe, expectedVersion);
	if (!reported) {
		throw new Error(`O runtime em ${sourceLabel} não executou (${exe}).`);
	}
	const major = Number(reported.replace(/^v/, "").split(".")[0]);
	if (!Number.isInteger(major) || major < MIN_MAJOR) {
		throw new Error(
			`O runtime em ${sourceLabel} é ${reported}; o Ponto Digital precisa de Node ${MIN_MAJOR}+ ` +
				`(recomendado: v${nodeRuntimeVersion()}).`,
		);
	}
	return reported;
}

/** ZIP válido começa com "PK\x03\x04" (arquivo local) ou "PK\x05\x06" (vazio). */
function looksLikeZip(file) {
	let descriptor;
	try {
		descriptor = openSync(file, "r");
		const header = Buffer.alloc(4);
		const read = readSync(descriptor, header, 0, header.length, 0);
		return read === 4 && header[0] === 0x50 && header[1] === 0x4b;
	} catch {
		return false;
	} finally {
		if (descriptor !== undefined) closeSync(descriptor);
	}
}

/** Mínimo plausível para o zip oficial do Node (o real tem ~30 MB). */
const MIN_RUNTIME_ZIP_BYTES = 20 * 1024 * 1024;

function runtimeZipIsUsable(file) {
	return existsSync(file) && statSync(file).size >= MIN_RUNTIME_ZIP_BYTES && looksLikeZip(file);
}

/** Procura `node.exe` em qualquer subpasta (o nome da pasta do zip pode variar). */
function findNodeExecutable(directory, depth = 0) {
	if (!existsSync(directory) || depth > 4) return null;
	const direct = path.join(directory, "node.exe");
	if (existsSync(direct)) return direct;
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		if (!entry.isDirectory()) continue;
		const found = findNodeExecutable(path.join(directory, entry.name), depth + 1);
		if (found) return found;
	}
	return null;
}

async function downloadRuntime(zipFile, version, log) {
	if (runtimeZipIsUsable(zipFile)) {
		log(`   reutilizando zip do cache: ${path.basename(zipFile)}`);
		return zipFile;
	}
	// Um zip parcial de uma execução anterior não pode ser reaproveitado.
	rmSync(zipFile, { force: true });
	const url = `https://nodejs.org/dist/v${version}/node-v${version}-win-x64.zip`;
	log(`   baixando runtime: ${url}`);
	const response = await fetch(url);
	if (!response.ok || !response.body) {
		throw new Error(`Download do Node falhou (HTTP ${response.status}).`);
	}
	mkdirSync(path.dirname(zipFile), { recursive: true });
	const partial = `${zipFile}.partial`;
	await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
	const size = statSync(partial).size;
	if (size < MIN_RUNTIME_ZIP_BYTES || !looksLikeZip(partial)) {
		rmSync(partial, { force: true });
		throw new Error(`O download do Node veio incompleto ou inválido (${size} bytes).`);
	}
	rmSync(zipFile, { force: true });
	copyFileSync(partial, zipFile);
	rmSync(partial, { force: true });
	return zipFile;
}

function extractNodeFromZip(zipFile, workDir, version) {
	rmSync(workDir, { recursive: true, force: true });
	mkdirSync(workDir, { recursive: true });
	const attempts = [];
	if (process.platform === "win32") {
		// Expand-Archive existe em qualquer Windows 10/11.
		attempts.push({
			command: "powershell",
			args: [
				"-NoProfile",
				"-ExecutionPolicy",
				"Bypass",
				"-Command",
				`Expand-Archive -LiteralPath '${zipFile}' -DestinationPath '${workDir}' -Force`,
			],
		});
		// Plano B: o `tar` (bsdtar) também abre ZIP e vem no Windows 10+.
		attempts.push({ command: "tar", args: ["-xf", zipFile, "-C", workDir] });
	} else {
		// O pacote contém um runtime Windows, mas a preparação também pode rodar
		// em Linux/macOS, onde PowerShell não está necessariamente instalado.
		attempts.push({ command: "unzip", args: ["-q", "-o", zipFile, "-d", workDir] });
	}

	const errors = [];
	for (const attempt of attempts) {
		try {
			execFileSync(attempt.command, attempt.args, { stdio: "pipe", windowsHide: true });
		} catch (error) {
			errors.push(`${attempt.command}: ${error instanceof Error ? error.message : String(error)}`);
		}
		const found = findNodeExecutable(workDir);
		if (found) return found;
		errors.push(`${attempt.command}: terminou sem extrair node.exe`);
	}
	const contents = existsSync(workDir) ? readdirSync(workDir).join(", ") : "(pasta ausente)";
	throw new Error(
		`node.exe não encontrado no zip ${path.basename(zipFile)} (procurado em ${path.join(workDir, `node-v${version}-win-x64`)}). ` +
			`Tentativas: ${errors.join(" | ")}. Conteúdo extraído: ${contents}.`,
	);
}

/**
 * Garante `targetDir/node.exe` e devolve `{ ok, source, version, executable }`.
 */
export async function ensureNodeRuntime({ targetDir, cacheDir, configured, log = console.log }) {
	const exe = path.join(targetDir, "node.exe");
	if (existsSync(exe)) {
		const reported = runtimeVersion(exe, nodeRuntimeVersion());
		if (reported) return { ok: true, source: "já presente no pacote", version: reported, executable: exe };
		rmSync(exe, { force: true });
	}

	const manual = nodeExecutableIn(configured);
	if (manual) {
		const reported = assertUsable(manual, "NODE_PORTABLE_RUNTIME");
		copyRuntimeFiles(manual, targetDir);
		log(`   runtime embutido de ${manual} (${reported})`);
		return { ok: true, source: manual, version: reported, executable: exe };
	}

	const version = nodeRuntimeVersion();
	const extractDir = path.join(cacheDir, "extract");
	const zipFile = path.join(cacheDir, `node-v${version}-win-x64.zip`);
	try {
		await downloadRuntime(zipFile, version, log);
		const extracted = extractNodeFromZip(zipFile, extractDir, version);
		const reported = assertUsable(extracted, "download oficial", version);
		copyRuntimeFiles(extracted, targetDir);
		log(`   runtime embutido: Node ${reported}`);
		return { ok: true, source: "nodejs.org", version: reported, executable: exe };
	} catch (error) {
		const downloadError = error instanceof Error ? error.message : String(error);
		// Zip corrompido não pode envenenar o cache para as próximas execuções.
		rmSync(zipFile, { force: true });
		// Último recurso no Windows: usa o próprio Node que está executando o
		// build (o runner do GitHub Actions já tem um Node oficial instalado).
		// Isso evita que um download/extrator instável quebre a release.
		if (process.platform === "win32") {
			try {
				const reported = assertUsable(process.execPath, "Node que executa o build");
				copyRuntimeFiles(process.execPath, targetDir);
				log(`   download falhou (${downloadError}); usando o Node do build: ${reported}`);
				return { ok: true, source: process.execPath, version: reported, executable: exe };
			} catch {
				// Segue para a mensagem completa abaixo.
			}
		}
		throw new Error(
			"Runtime do Node não disponível: " +
				`${downloadError}\n` +
				"Sem internet no build? Aponte um Node 24 já instalado na máquina:\n" +
				'  $env:NODE_PORTABLE_RUNTIME = "C:\\caminho\\para\\node.exe"\n' +
				"  pnpm build:installer",
		);
	} finally {
		// O zip basta para o cache; a pasta extraída só ocupa espaço e pode
		// ficar incompleta se o job for interrompido.
		rmSync(extractDir, { recursive: true, force: true });
	}
}

/** Versão do runtime embutido no pacote, se já existir. */
export function embeddedRuntimeVersion(targetDir) {
	const exe = path.join(targetDir, "node.exe");
	return existsSync(exe) ? runtimeVersion(exe, nodeRuntimeVersion()) : null;
}

/** Lê a versão do desktop/package.json (nome do artefato do instalador). */
export function installerVersion(repoRoot) {
	const pkg = JSON.parse(readFileSync(path.join(repoRoot, "desktop", "package.json"), "utf8"));
	return pkg.version;
}
