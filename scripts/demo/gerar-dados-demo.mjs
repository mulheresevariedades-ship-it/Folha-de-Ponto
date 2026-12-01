#!/usr/bin/env node
/**
 * Gera os arquivos FICTÍCIOS usados na apresentação (pasta demo/).
 *
 * Nenhum dado aqui é real: nomes inventados, matrículas sequenciais, CPFs
 * gerados com dígito verificador válido apenas para passar na validação, e
 * e-mails no domínio reservado example.org (RFC 2606), que nunca entrega.
 *
 * Uso: node scripts/demo/gerar-dados-demo.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.resolve(import.meta.dirname, "../../artifacts/api-server/package.json"));
const XLSX = require("xlsx");

const outDir = path.resolve(import.meta.dirname, "../../demo");
mkdirSync(outDir, { recursive: true });

/** CPF fictício com dígitos verificadores corretos, a partir de uma semente. */
function fakeCpf(seed) {
	const base = String(100000000 + seed * 7919).slice(-9).split("").map(Number);
	const digit = (nums) => {
		const sum = nums.reduce((acc, n, i) => acc + n * (nums.length + 1 - i), 0);
		const rest = (sum * 10) % 11;
		return rest === 10 ? 0 : rest;
	};
	const d1 = digit(base);
	const d2 = digit([...base, d1]);
	const all = [...base, d1, d2].join("");
	return `${all.slice(0, 3)}.${all.slice(3, 6)}.${all.slice(6, 9)}-${all.slice(9)}`;
}

const servidores = [
	["Ana Beatriz Demonstração", 40, "Não"],
	["Bruno Carvalho Exemplo", 20, "Sim"],
	["Carla Dias Fictícia", 40, "Não"],
	["Daniel Esteves Teste", 30, "Não"],
	["Eduarda Fonseca Modelo", 20, "Sim"],
	["Fábio Gomes Amostra", 40, "Não"],
];

const servidoresRows = [
	["Nome", "Matrícula", "CPF", "E-mail", "Carga Horária", "Acumula cargo (Sim/Não)"],
	...servidores.map(([nome, carga, acumula], i) => [
		nome,
		`DEMO${String(i + 1).padStart(4, "0")}`,
		fakeCpf(i + 1),
		`servidor${i + 1}@example.org`,
		carga,
		acumula,
	]),
];

const calendarioRows = [
	["Data", "Especificação"],
	["01/01/2027", "Feriado Nacional - Confraternização Universal"],
	["08/02/2027", "Ponto Facultativo - Carnaval"],
	["09/02/2027", "Ponto Facultativo - Carnaval"],
	["10/02/2027", "Ponto Facultativo - Quarta-feira de Cinzas (até 14h)"],
	["26/03/2027", "Feriado Nacional - Paixão de Cristo"],
	["21/04/2027", "Feriado Nacional - Tiradentes"],
	["01/05/2027", "Feriado Nacional - Dia do Trabalho"],
	["05/07/2027", "Recesso Acadêmico"],
	["06/07/2027", "Recesso Acadêmico"],
	["07/07/2027", "Recesso Acadêmico"],
];

function writeSheet(rows, file, sheetName) {
	const workbook = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), sheetName);
	const target = path.join(outDir, file);
	writeFileSync(target, XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }));
	console.log(`gerado: ${path.relative(process.cwd(), target)}`);
}

writeSheet(servidoresRows, "servidores-ficticios.xlsx", "Servidores");
writeSheet(calendarioRows, "calendario-ficticio-2027.xlsx", "Calendário");
