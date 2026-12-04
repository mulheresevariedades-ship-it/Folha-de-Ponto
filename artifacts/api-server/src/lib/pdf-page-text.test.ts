import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PageRaster } from "./pdf-raster";
import { OcrError } from "./ocr";
import { competencyFromPage, readPageText, type PageTextResult, type PageTextTools } from "./pdf-page-text";

const rasterFake: PageRaster = {
	bytes: Buffer.from("imagem-falsa"),
	format: "png",
	width: 1654,
	height: 2339,
	dpi: 200,
};

const textoFolha = "FOLHA DE PONTO\nCompetencia: 01/2027\nServidor: Maria Silva Santos\nMatricula: 12345";

/** Ferramentas desligadas: reproduz um computador sem poppler e sem OCR. */
function semFerramentas(): PageTextTools {
	return {
		readWithPdftotext: async () => null,
		renderWithPdftoppm: async () => null,
		extractRaster: async () => null,
		ocr: null,
	};
}

async function lerPagina(tools: Partial<PageTextTools>, embeddedText = "") {
	return readPageText({
		pdfPath: "folha.pdf",
		pageNumber: 1,
		fileBuffer: Buffer.from("pdf"),
		embeddedText,
		tools: { ...semFerramentas(), ...tools },
	});
}

describe("readPageText", () => {
	it("usa o pdftotext quando o poppler está instalado", async () => {
		let ocrChamado = false;
		const result = await lerPagina({
			readWithPdftotext: async () => textoFolha,
			ocr: {
				recognize: async () => {
					ocrChamado = true;
					return { text: "", confidence: 0 };
				},
			},
		});
		assert.equal(result.source, "conteudo-pdf");
		assert.equal(result.ocrApplied, false);
		assert.equal(result.ocrUnavailable, false);
		assert.equal(result.text, textoFolha);
		assert.equal(ocrChamado, false, "com texto legível o OCR não deve ser chamado");
	});

	it("usa a camada de texto lida em JavaScript puro quando não há pdftotext", async () => {
		const result = await lerPagina({}, textoFolha);
		assert.equal(result.source, "conteudo-pdf");
		assert.equal(result.ocrApplied, false);
		assert.equal(result.text, textoFolha);
	});

	it("faz OCR da imagem extraída do próprio arquivo, sem depender do poppler", async () => {
		let popplerChamado = false;
		const recebidas: Buffer[] = [];
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			renderWithPdftoppm: async () => {
				popplerChamado = true;
				return Buffer.from("png");
			},
			ocr: {
				recognize: async (image: Buffer) => {
					recebidas.push(image);
					return { text: textoFolha, confidence: 92 };
				},
			},
		});
		assert.equal(result.source, "ocr-conteudo-pdf");
		assert.equal(result.ocrApplied, true);
		assert.equal(result.ocrUnavailable, false);
		assert.equal(result.lowConfidence, false);
		assert.equal(result.ocrConfidence, 92);
		assert.equal(result.ocrStrategy, "imagem-js");
		assert.equal(popplerChamado, false, "com a imagem do próprio arquivo o poppler é desnecessário");
		assert.equal(recebidas.length, 1);
		assert.ok(recebidas[0].equals(rasterFake.bytes), "o OCR recebe os bytes da imagem");
	});

	it("usa o poppler quando a página não tem imagem aproveitável", async () => {
		const result = await lerPagina({
			extractRaster: async () => null,
			renderWithPdftoppm: async () => Buffer.from("png"),
			ocr: { recognize: async () => ({ text: textoFolha, confidence: 80 }) },
		});
		assert.equal(result.source, "ocr-conteudo-pdf");
		assert.equal(result.ocrApplied, true);
		assert.equal(result.ocrStrategy, "poppler");
	});

	it("avisa quando o OCR lê com confiança baixa", async () => {
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			ocr: { recognize: async () => ({ text: "FOLHA DE PONTO\nCompetencia: 0l/20Z7", confidence: 35 }) },
		});
		assert.equal(result.ocrApplied, true);
		assert.equal(result.lowConfidence, true, "confiança baixa precisa ser sinalizada");
		assert.equal(result.ocrConfidence, 35);
	});

	it("tenta a próxima estratégia quando a primeira falha", async () => {
		let chamadas = 0;
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			renderWithPdftoppm: async () => Buffer.from("png"),
			ocr: {
				recognize: async () => {
					chamadas += 1;
					if (chamadas === 1) throw new Error("falhou a imagem extraída");
					return { text: textoFolha, confidence: 88 };
				},
			},
		});
		assert.equal(chamadas, 2);
		assert.equal(result.ocrApplied, true);
		assert.equal(result.ocrStrategy, "poppler");
	});

	it("marca OCR indisponível quando não existe nenhuma estratégia", async () => {
		const result = await lerPagina({});
		assert.equal(result.ocrUnavailable, true);
		assert.equal(result.ocrApplied, false);
		assert.equal(result.text, "");
		assert.equal(result.ocrUnavailableReason, "motor-indisponivel");
	});

	it("marca OCR indisponível quando o motor de OCR falha em todas as estratégias", async () => {
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			renderWithPdftoppm: async () => Buffer.from("png"),
			ocr: {
				recognize: async () => {
					throw new Error("modelo de idioma indisponível");
				},
			},
		});
		assert.equal(result.ocrUnavailable, true);
		assert.equal(result.ocrApplied, false);
		assert.equal(result.ocrUnavailableReason, "leitura-falhou");
	});

	it("guarda o motivo da falha do OCR para a conferência manual", async () => {
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			renderWithPdftoppm: async () => Buffer.from("png"),
			ocr: {
				recognize: async () => {
					throw new OcrError("Tempo limite do OCR excedido (leitura da imagem).", "tempo-limite");
				},
			},
		});
		assert.equal(result.ocrUnavailable, true);
		assert.equal(result.ocrUnavailableReason, "tempo-limite");
	});

	it("lê só o cabeçalho em alta resolução quando ele já traz os campos", async () => {
		let paginaInteiraChamada = false;
		const dpis: number[] = [];
		const headerFake: PageRaster = {
			...rasterFake,
			bytes: Buffer.from("cabecalho"),
			width: 2480,
			height: 1045,
			dpi: 300,
		};
		const result = await lerPagina({
			extractHeaderRaster: async () => headerFake,
			extractRaster: async () => {
				paginaInteiraChamada = true;
				return rasterFake;
			},
			ocr: {
				recognize: async (_image: Buffer, options?: { dpi?: number }) => {
					if (options?.dpi) dpis.push(options.dpi);
					return {
						text: "REGISTRO DE FREQUÊNCIA REFERÊNCIA: SETEMBRO/2026\nNOME DO SERVIDOR: Maria Silva Santos\nMATRÍCULA: 12345",
						confidence: 91,
					};
				},
			},
		});
		assert.equal(result.ocrStrategy, "imagem-js");
		assert.equal(result.ocrConfidence, 91);
		assert.equal(result.lowConfidence, false);
		assert.equal(paginaInteiraChamada, false, "com o cabeçalho resolvido a página inteira é dispensável");
		assert.deepEqual(dpis, [300], "a resolução real da faixa vai para o Tesseract");
	});

	it("volta para a página inteira quando o cabeçalho não traz a competência", async () => {
		let paginaInteiraChamada = false;
		let leituras = 0;
		const result = await lerPagina({
			extractHeaderRaster: async () => ({ ...rasterFake, bytes: Buffer.from("cabecalho"), dpi: 300 }),
			extractRaster: async () => {
				paginaInteiraChamada = true;
				return rasterFake;
			},
			ocr: {
				recognize: async () => {
					leituras += 1;
					return leituras === 1
						? { text: "NOME DO SERVIDOR: Maria Silva Santos", confidence: 70 }
						: { text: textoFolha, confidence: 90 };
				},
			},
		});
		assert.equal(paginaInteiraChamada, true);
		assert.equal(leituras, 2);
		assert.equal(result.ocrConfidence, 90);
		assert.match(result.text, /01\/2027/);
	});

	it("manda para revisão quando as passadas do OCR divergem", async () => {
		const conflito = "matrícula lida de formas diferentes (12345 / 12346)";
		const result = await lerPagina({
			extractRaster: async () => rasterFake,
			ocr: { recognize: async () => ({ text: textoFolha, confidence: 92, conflicts: [conflito] }) },
		});
		assert.equal(result.ocrApplied, true);
		assert.equal(result.lowConfidence, true, "conflito não pode passar como leitura confiável");
		assert.deepEqual(result.ocrConflicts, [conflito]);
	});
});

/** Resultado de OCR já pronto, para testar a decisão sobre a competência. */
function resultadoOcr(overrides: Partial<PageTextResult> = {}): PageTextResult {
	return {
		text: textoFolha,
		source: "ocr-conteudo-pdf",
		ocrApplied: true,
		ocrConfidence: 90,
		ocrUnavailable: false,
		ocrUnavailableReason: null,
		ocrUnavailableDetail: null,
		lowConfidence: false,
		ocrConflicts: [],
		ocrStrategy: "imagem-js",
		...overrides,
	};
}

describe("competência confiável da página", () => {
	it("mantém a competência quando só a matrícula divergiu", () => {
		const result = resultadoOcr({
			lowConfidence: true,
			ocrConflicts: ["matrícula lida de formas diferentes (12345 / 12346)"],
		});
		assert.equal(competencyFromPage(result), "2027-01");
	});

	it("descarta a competência quando as passadas divergem nela", () => {
		const result = resultadoOcr({
			lowConfidence: true,
			ocrConflicts: ["competência lida de formas diferentes (2026-09 / 2026-08)"],
		});
		assert.equal(competencyFromPage(result), null);
	});

	it("descarta a competência de OCR com confiança abaixo do mínimo", () => {
		assert.equal(competencyFromPage(resultadoOcr({ ocrConfidence: 59, lowConfidence: true })), null);
	});

	it("usa a competência da camada de texto sem exigir confiança de OCR", () => {
		const result = resultadoOcr({
			source: "conteudo-pdf",
			ocrApplied: false,
			ocrConfidence: 0,
			ocrStrategy: null,
		});
		assert.equal(competencyFromPage(result), "2027-01");
	});
});
