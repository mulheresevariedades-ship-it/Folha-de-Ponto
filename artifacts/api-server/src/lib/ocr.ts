/**
 * OCR das páginas digitalizadas, sem depender do `poppler`.
 *
 * O motor é o `tesseract.js` (WASM puro, já usado pelo projeto). O que era
 * impeditivo até aqui era a *imagem*: o `pdftoppm` do poppler gerava o PNG
 * da página e ele não existe na Vercel nem no modo portátil. Agora a imagem vem
 * do próprio arquivo (`pdf-raster.ts`), então o OCR funciona nos dois ambientes.
 *
 * O modelo de idioma acompanha o programa: no modo portátil ele é copiado
 * para `tessdata/` dentro do pacote e na Vercel o build o embaraça na
 * função. Só quando não há modelo local a API o baixa do CDN — e, mesmo
 * assim, com limite de tempo, para não prender a requisição.
 */
import { createWorker, PSM, type Worker } from "tesseract.js";
import { existsSync, mkdirSync, readFileSync, readdirSync, type Dirent } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { competencyFromContent, matriculaFromContent, stripAccents } from "./timesheet-files";

export type OcrOutcome = {
	/** Texto lido na imagem. */
	text: string;
	/** Confiança do OCR, de 0 a 100. */
	confidence: number;
	/**
	 * Campos que as duas passadas leram de formas diferentes (ex.: matrícula).
	 * Quando há divergência, o chamador manda a página para conferência manual:
	 * é melhor do que escolher um dos valores no escuro.
	 */
	conflicts?: string[];
};

/** Motor de OCR usado pela leitura das páginas (trocável nos testes). */
export type OcrEngine = {
	recognize(image: Buffer, options?: { dpi?: number }): Promise<OcrOutcome>;
};

/** Confiança mínima para confiar no que o OCR leu. */
export const OCR_MIN_CONFIDENCE = 60;

/**
 * Por que o OCR não conseguiu ler a página.
 *
 * O motivo vai para a nota da folha: o operador precisa saber se o problema
 * foi o modelo de idioma, o prazo estourado ou o motor do OCR.
 */
export type OcrFailureReason =
	| "modelo-indisponivel"
	| "tempo-limite"
	| "motor-indisponivel"
	| "leitura-falhou"
	/** A página tem imagem, mas o formato do fluxo não pôde ser rasterizado. */
	| "formato-imagem-nao-suportado";

/** Erro do OCR com o motivo da falha. */
export class OcrError extends Error {
	constructor(
		message: string,
		readonly reason: OcrFailureReason,
	) {
		super(message);
		this.name = "OcrError";
	}
}

const DEFAULT_LANGUAGES = "por+eng";

/**
 * Tempo máximo de uma leitura de OCR (carregar o modelo + ler a imagem).
 *
 * Sem esse limite, uma rede lenta ou indisponível — o caso da Vercel
 * baixando o modelo do CDN — prende a requisição até o servidor derrubar
 * ela. Estourado o tempo, a página é marcada para conferência manual: é
 * melhor do que inventar dado ou travar o lote.
 */
const DEFAULT_TIMEOUT_MS = 60_000;

function ocrTimeoutMs(): number {
	const raw = Number(process.env.PONTO_OCR_TIMEOUT_MS ?? "");
	return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TIMEOUT_MS;
}

async function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
	let timer: NodeJS.Timeout | undefined;
	try {
		return await Promise.race([
			work,
			new Promise<never>((_resolve, reject) => {
				timer = setTimeout(
					() => reject(new OcrError(`Tempo limite do OCR excedido (${label}).`, "tempo-limite")),
					ms,
				);
				timer.unref?.();
			}),
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}

function configuredLanguages(): string[] {
	const raw = process.env.PONTO_OCR_LANGUAGES ?? DEFAULT_LANGUAGES;
	return raw
		.split("+")
		.map((item) => item.trim())
		.filter((item) => item.length > 0);
}

/**
 * Procura pastas `tessdata` dentro de um diretório (até a profundidade dada).
 *
 * Na Vercel o modelo entra na função por `includeFiles`, que guarda os
 * arquivos mantendo o caminho do repositório (`artifacts/api-server/dist/
 * ocr/tessdata`); o bundle, porém, roda em `api/index.js`. Em vez de cravar
 * esse caminho aqui, a pasta é procurada no disco.
 */
export function* pastasTessdata(raiz: string, profundidade: number): Generator<string> {
	if (profundidade < 0) return;
	let entradas: Dirent[];
	try {
		entradas = readdirSync(raiz, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entrada of entradas) {
		if (!entrada.isDirectory()) continue;
		if (entrada.name === "node_modules" || entrada.name.startsWith(".")) continue;
		const caminho = path.join(raiz, entrada.name);
		if (entrada.name === "tessdata") {
			yield caminho;
			continue;
		}
		yield* pastasTessdata(caminho, profundidade - 1);
	}
}

/**
 * Procura o script do worker do OCR no disco da função.
 *
 * O runtime embarcado pelo build fica em `<programa>/ocr/tesseract`; o
 * deploy pode guardá-lo em outro caminho dentro da função, então a pasta
 * `tesseract` é procurada no disco.
 */
export function* pastasWorkerOcr(raiz: string, profundidade: number): Generator<string> {
	if (profundidade < 0) return;
	let entradas: Dirent[];
	try {
		entradas = readdirSync(raiz, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entrada of entradas) {
		if (!entrada.isDirectory()) continue;
		if (entrada.name === "node_modules" || entrada.name.startsWith(".")) continue;
		const caminho = path.join(raiz, entrada.name);
		if (entrada.name === "tesseract") {
			yield caminho;
			continue;
		}
		yield* pastasWorkerOcr(caminho, profundidade - 1);
	}
}

let pastasTessdataCache: string[] | null = null;
let pastasWorkerCache: string[] | null = null;

/**
 * Onde está o script do worker do OCR.
 *
 * O `tesseract.js` resolve o worker por caminho (`new Worker(workerPath)`) e
 * o núcleo WASM por `require('tesseract.js-core/...')`. Em deploy, esses
 * arquivos não são acompanhados pelo empacotador — o worker nunca sobe e o
 * OCR trava até o prazo. O build copia o conjunto para
 * `<programa>/ocr/tesseract` (`ocr-runtime.mjs`) e o OCR aponta para lá.
 */
export function resolveWorkerPath(): string | undefined {
	let base: string;
	try {
		base = path.dirname(fileURLToPath(import.meta.url));
	} catch {
		return undefined;
	}
	const dentroDe = (pasta: string) =>
		path.join(pasta, "node_modules", "tesseract.js", "src", "worker-script", "node", "index.js");
	const candidatos = [
		dentroDe(path.join(base, "ocr", "tesseract")),
		dentroDe(path.join(base, "tesseract")),
	];
	for (const candidato of candidatos) {
		if (existsSync(candidato)) return candidato;
	}
	// Varredura: o deploy pode ter guardado o runtime em outro caminho.
	pastasWorkerCache ??= [...pastasWorkerOcr(process.cwd(), 5)];
	for (const pasta of pastasWorkerCache) {
		const candidato = dentroDe(pasta);
		if (existsSync(candidato)) return candidato;
	}
	return undefined;
}

/** Pastas onde o modelo de idioma pode estar, em ordem de prioridade. */
function candidateFolders(): string[] {
	const candidates: string[] = [];
	if (process.env.PONTO_TESSDATA_PATH) candidates.push(process.env.PONTO_TESSDATA_PATH);
	try {
		const base = path.dirname(fileURLToPath(import.meta.url));
		// O modelo embarcado pelo build fica ao lado do programa, em
		// `ocr/tessdata` (Vercel e modo portátil).
		candidates.push(path.join(base, "ocr", "tessdata"), path.join(base, "tessdata"));
	} catch {
		// Bundle sem `import.meta.url`: segue com o download.
	}
	// Na Vercel o modelo pode ficar na raiz do programa (`/var/task/tessdata`)
	// ou no caminho que o `includeFiles` preservou.
	candidates.push(path.join(process.cwd(), "tessdata"), path.join(process.cwd(), "static", "tessdata"));
	// Varredura curta: acha a pasta do modelo mesmo quando o deploy a
	// guardou em outro lugar dentro da função.
	pastasTessdataCache ??= [...pastasTessdata(process.cwd(), 6)];
	candidates.push(...pastasTessdataCache);
	return candidates;
}

/**
 * Onde estão os modelos de idioma.
 *
 * Prioridade:
 * 1. `PONTO_TESSDATA_PATH` (apontado pelo operador);
 * 2. a pasta `tessdata` ao lado do bundle (modo portátil);
 * 3. a pasta `tessdata` na raiz do programa (Vercel);
 * 4. internet (padrão do `tesseract.js`).
 */
function resolveLanguageAssets(): { langPath?: string; languages: string[] } {
	const languages = configuredLanguages();
	for (const candidate of candidateFolders()) {
		if (!candidate || !existsSync(candidate)) continue;
		const available = languages.filter((language) => existsSync(path.join(candidate, `${language}.traineddata.gz`)));
		if (available.length > 0) return { langPath: candidate, languages: available };
	}
	return { languages };
}

/** Pasta de cache do modelo de idioma (evita baixar de novo a cada reinício). */
function resolveCachePath(): string {
	const dir = process.env.PONTO_OCR_CACHE ?? path.join(os.tmpdir(), "ponto-ocr-cache");
	try {
		mkdirSync(dir, { recursive: true });
	} catch {
		// Sem permissão de escrita: o `tesseract.js` apenas não guarda cache.
	}
	return dir;
}

let activeWorker: Worker | null = null;
let activeKey = "";
let idleTimer: NodeJS.Timeout | null = null;

/**
 * Fila do OCR: uma leitura por vez.
 *
 * O worker do tesseract é único e os parâmetros (PSM, espaçamento) valem para
 * ele até serem trocados. Duas requisições simultâneas não podem trocar o PSM
 * no meio da leitura da outra — por isso cada página inteira (as duas
 * passadas) entra na fila.
 */
let ocrQueue: Promise<unknown> = Promise.resolve();

function serializeOcr<T>(work: () => Promise<T>): Promise<T> {
	const run = ocrQueue.then(work, work);
	ocrQueue = run.then(
		() => undefined,
		() => undefined,
	);
	return run;
}

/** Uma passada de leitura e o modo de segmentação usado nela. */
export type OcrPass = {
	label: string;
	psm: PSM;
	text: string;
	confidence: number;
};

/**
 * Duas passadas, dois recortes diferentes da página.
 *
 * Numa folha de ponto digitalizada a passada "bloco" lê bem o cabeçalho
 * (nome, matrícula, cargo); a passada "automática" separa os quadros do
 * formulário e enxerga a linha `REFERÊNCIA: SETEMBRO/2026`, que a passada de
 * bloco costuma perder. Nenhuma das duas lê tudo sozinha: o texto final é a
 * união das duas, sem repetir linha já presente.
 */
export const OCR_PASSES: ReadonlyArray<{ label: string; psm: PSM }> = [
	{ label: "bloco", psm: PSM.SINGLE_BLOCK },
	{ label: "automatico", psm: PSM.AUTO },
];

function normalizeLine(line: string): string[] {
	return stripAccents(line)
		.toLocaleLowerCase("pt-BR")
		.replace(/[^a-z0-9]+/g, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
}

/** As duas linhas dizem a mesma coisa? (tokens em comum sobre a menor). */
function sameLine(left: string[], right: string[]): boolean {
	if (!left.length || !right.length) return false;
	if (left.join(" ") === right.join(" ")) return true;
	const smaller = left.length <= right.length ? left : right;
	const larger = new Set(left.length <= right.length ? right : left);
	const common = smaller.filter((token) => larger.has(token)).length;
	return common / smaller.length >= 0.7;
}

function conflictMessage(field: "matrícula" | "competência", values: string[]): string {
	return `${field} lida de formas diferentes (${values.join(" / ")})`;
}

/**
 * Junta as passadas em um só resultado.
 *
 * A passada de maior confiança fornece o texto base; as linhas da outra que
 * não aparecem nela são anexadas. Quando as duas passadas leem a matrícula ou
 * a competência de formas diferentes, o conflito é registrado — o chamador
 * marca a página para conferência manual em vez de inventar um valor.
 */
export function mergeOcrPasses(passes: OcrPass[]): OcrOutcome {
	const valid = passes.filter((pass) => pass.text.trim().length > 0);
	if (!valid.length) {
		return {
			text: "",
			confidence: Math.round(Math.max(0, ...passes.map((pass) => pass.confidence || 0))),
			conflicts: [],
		};
	}
	const ranked = [...valid].sort((left, right) => right.confidence - left.confidence);
	const base = ranked[0];
	const lines = base.text.split(/\r?\n/);
	const known = lines.map(normalizeLine).filter((tokens) => tokens.length > 0);
	for (const pass of ranked.slice(1)) {
		for (const line of pass.text.split(/\r?\n/)) {
			const tokens = normalizeLine(line);
			if (!tokens.length) continue;
			if (known.some((existing) => sameLine(existing, tokens))) continue;
			lines.push(line.trimEnd());
			known.push(tokens);
		}
	}

	const conflicts: string[] = [];
	const matriculas = [...new Set(valid.map((pass) => matriculaFromContent(pass.text)).filter((value): value is string => Boolean(value)))];
	if (matriculas.length > 1) conflicts.push(conflictMessage("matrícula", matriculas));
	const competencies = [...new Set(valid.map((pass) => competencyFromContent(pass.text)).filter((value): value is string => Boolean(value)))];
	if (competencies.length > 1) conflicts.push(conflictMessage("competência", competencies));

	return {
		text: lines.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
		confidence: Math.round(Math.max(...valid.map((pass) => pass.confidence))),
		conflicts,
	};
}

/** Tempo de ociosidade antes de liberar o worker (padrão: 2 min). */
function ocrIdleMs(): number {
	const value = Number(process.env.PONTO_OCR_IDLE_MS);
	return Number.isFinite(value) && value >= 0 ? value : 120_000;
}

function cancelIdleTermination(): void {
	if (idleTimer) {
		clearTimeout(idleTimer);
		idleTimer = null;
	}
}

/**
 * Mantém o worker aquecido entre lotes. O encerramento só acontece após um
 * período sem uso, evitando pagar a inicialização do tesseract a cada arquivo
 * sem deixar um processo filho vivo para sempre.
 */
function scheduleIdleTermination(): void {
	cancelIdleTermination();
	const delay = ocrIdleMs();
	if (!activeWorker || delay <= 0) return;
	idleTimer = setTimeout(() => {
		void terminateOcr();
	}, delay);
	// Não impede o processo de encerrar (testes, CLI, modo portátil).
	idleTimer.unref?.();
}

/** Última falha do OCR nesta instância (para o diagnóstico da API). */
let lastFailure: { reason: OcrFailureReason; message: string; at: string } | null = null;

/** Classifica a falha do `tesseract.js` em um motivo que o operador entende. */
function classifyFailure(error: unknown): OcrError {
	if (error instanceof OcrError) return error;
	const message = error instanceof Error ? error.message : String(error);
	const reason: OcrFailureReason =
		/traineddata|langPath|idioma|language/i.test(message)
			? "modelo-indisponivel"
			: "motor-indisponivel";
	return new OcrError(message, reason);
}

async function ensureWorker(deadline: number): Promise<Worker> {
	const { langPath, languages } = resolveLanguageAssets();
	const key = `${langPath ?? "cdn"}|${languages.join("+")}`;
	cancelIdleTermination();
	if (activeWorker && activeKey === key) return activeWorker;
	if (activeWorker) {
		await activeWorker.terminate().catch(() => undefined);
		activeWorker = null;
	}
	const opcoes: Record<string, unknown> = {
		langPath,
		cachePath: resolveCachePath(),
		logger: () => undefined,
		errorHandler: () => {
			// O worker falhou (ou foi congelado e morreu): o próximo OCR
			// precisa de um worker novo.
			activeWorker = null;
			activeKey = "";
		},
	};
	// Só quando o runtime embarcado existe: senão o `tesseract.js` usa o
	// caminho padrão dele (o `node_modules` do servidor).
	const workerPath = resolveWorkerPath();
	if (workerPath) opcoes.workerPath = workerPath;
	const creating = createWorker(languages.join("+"), undefined, opcoes);
	// Se o tempo estourar enquanto o motor ainda está subindo, o worker que
	// chegar depois é encerrado — ele não pode ficar rodando à toa.
	let cancelado = false;
	const vigia = creating.then((tardio) => {
		if (cancelado) {
			void tardio.terminate().catch(() => undefined);
			throw new Error("Motor de OCR cancelado.");
		}
		return tardio;
	});
	try {
		const worker = await withTimeout(vigia, Math.max(1, deadline - Date.now()), "motor de OCR");
		activeWorker = worker;
		activeKey = key;
		return worker;
	} catch (error) {
		cancelado = true;
		throw classifyFailure(error);
	}
}

/** Uma passada de leitura: ajusta o PSM, lê e devolve texto e confiança. */
async function recognizePass(
	worker: Worker,
	image: Buffer,
	pass: { label: string; psm: PSM },
	deadline: number,
	dpi?: number,
): Promise<OcrPass> {
	await worker.setParameters({
		tessedit_pageseg_mode: pass.psm,
		// Preserva os espaços entre colunas do formulário (ex.: `MATRÍCULA: 123`).
		preserve_interword_spaces: "1",
		// Sem isso o Tesseract adivinha a resolução da faixa recortada e pode
		// confundir dígitos (1/7) justamente na matrícula.
		...(dpi ? { user_defined_dpi: String(dpi) } : {}),
	});
	const pending = worker.recognize(image);
	try {
		const result = await withTimeout(pending, Math.max(1, deadline - Date.now()), "leitura da imagem");
		const confidence = result.data.confidence;
		return {
			label: pass.label,
			psm: pass.psm,
			text: result.data.text ?? "",
			confidence: Number.isFinite(confidence) ? confidence : 0,
		};
	} catch (error) {
		// O worker é "abandonado": o `tesseract.js` pode ainda estar
		// mandando a imagem para ele. Encerrá-lo nesse instante faz a
		// biblioteca tentar falar com um worker morto, o que vira uma
		// rejeição não tratada e derruba o processo — o encerramento espera
		// o trabalho pendente terminar.
		activeWorker = null;
		activeKey = "";
		void pending.then(
			() => worker.terminate().catch(() => undefined),
			() => worker.terminate().catch(() => undefined),
		);
		throw error;
	}
}

/**
 * Lê o texto de uma imagem (PNG ou JPEG).
 *
 * Uma página digitalizada é lida em duas passadas (ver `OCR_PASSES`). O
 * resultado é a união das leituras, com a confiança da melhor passada e a
 * lista de campos em que elas divergiram. Uma passada que falhar não derruba a
 * outra: se a primeira leu, a página continua aproveitável.
 */
export async function recognizeImage(image: Buffer, options: { dpi?: number } = {}): Promise<OcrOutcome> {
	const deadline = Date.now() + ocrTimeoutMs();
	return serializeOcr(async () => {
		let worker: Worker;
		try {
			worker = await ensureWorker(deadline);
		} catch (error) {
			const failure = classifyFailure(error);
			lastFailure = { reason: failure.reason, message: failure.message, at: new Date().toISOString() };
			throw failure;
		}

		const passes: OcrPass[] = [];
		const failures: unknown[] = [];
		for (const pass of OCR_PASSES) {
			// Já estourou o prazo (ou é muito curto para valer a pena): não insiste.
			if (passes.length > 0 && deadline - Date.now() < 1_000) break;
			try {
				passes.push(await recognizePass(worker, image, pass, deadline, options.dpi));
			} catch (error) {
				failures.push(error);
				// A passada que falha descarta o worker (ver `recognizePass`);
				// insistir nele faria o tesseract falar com um worker morto.
				break;
			}
		}

		if (!passes.length) {
			const failure = classifyFailure(failures[0] ?? new Error("O OCR não leu a imagem."));
			lastFailure = { reason: failure.reason, message: failure.message, at: new Date().toISOString() };
			throw failure;
		}

		scheduleIdleTermination();
		return mergeOcrPasses(passes);
	});
}

/** Encerra o worker de OCR (usado no fim de cada lote). */
export async function terminateOcr(): Promise<void> {
	cancelIdleTermination();
	if (!activeWorker) return;
	const worker = activeWorker;
	activeWorker = null;
	activeKey = "";
	await worker.terminate().catch(() => undefined);
}

/** O OCR está disponível neste ambiente? */
export function isOcrAvailable(): boolean {
	try {
		createRequire(import.meta.url).resolve("tesseract.js");
		return true;
	} catch {
		return false;
	}
}

/**
 * Situação do OCR neste ambiente.
 *
 * Serve para o operador entender *por que* o OCR não rodou: modelo de
 * idioma ausente, motor indisponível ou prazo estourado. Não expõe
 * caminhos de arquivo, só o que importa.
 */
export function ocrDiagnostics(): {
	motorDisponivel: boolean;
	workerEmbutido: boolean;
	modeloLocal: { encontrado: boolean; idiomas: string[]; arquivos: string[]; status: string | null };
	cache: { arquivos: string[] };
	ultimaFalha: { reason: OcrFailureReason; message: string; at: string } | null;
} {
	const { langPath, languages } = resolveLanguageAssets();
	const cachePath = resolveCachePath();
	let arquivos: string[] = [];
	try {
		arquivos = readdirSync(cachePath).filter((nome) => nome.endsWith(".traineddata"));
	} catch {
		arquivos = [];
	}
	// A pasta do modelo pode existir mesmo sem nenhum modelo dentro (quando o
	// download no build falhou): o arquivo `MODELO.txt` conta o que houve.
	const pasta = langPath ?? candidateFolders().find((candidata) => existsSync(candidata));
	let arquivosDoModelo: string[] = [];
	let status: string | null = null;
	if (pasta) {
		try {
			arquivosDoModelo = readdirSync(pasta);
		} catch {
			arquivosDoModelo = [];
		}
		try {
			status = readFileSync(path.join(pasta, "MODELO.txt"), "utf8").trim();
		} catch {
			status = null;
		}
	}
	return {
		motorDisponivel: isOcrAvailable(),
		workerEmbutido: Boolean(resolveWorkerPath()),
		modeloLocal: {
			encontrado: Boolean(langPath),
			idiomas: languages,
			arquivos: arquivosDoModelo,
			status,
		},
		cache: { arquivos },
		ultimaFalha: lastFailure,
	};
}

