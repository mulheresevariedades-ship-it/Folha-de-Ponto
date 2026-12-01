import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { getGetTimesheetFileQueryKey, useGetTimesheetFile } from '@workspace/api-client-react';
import { LoadingTable, Modal } from '@/components/common';
import { competencyLabel, errorMessage } from '@/lib/format';

/** Extrai o nome do arquivo do Content-Disposition (ASCII ou RFC 5987). */
export async function fetchGeneratedPdf(employeeId: number, competency: string): Promise<{ blob: Blob; fileName: string }> {
  const response = await fetch(`/api/timesheets/generate?employeeId=${employeeId}&competency=${encodeURIComponent(competency)}`);
  if (!response.ok) {
    let message = response.status === 404 ? 'Servidor não encontrado para gerar a folha.' : 'Não foi possível gerar a folha em PDF.';
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === 'string' && body.message.trim()) message = body.message.trim();
    } catch {
      // resposta sem JSON: mantém a mensagem padrão
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  const ascii = /filename="([^"]+)"/i.exec(disposition);
  let fileName = `folha-${employeeId}-${competency}.pdf`;
  if (encoded?.[1]) {
    try { fileName = decodeURIComponent(encoded[1]); } catch { /* usa o padrão */ }
  } else if (ascii?.[1]) {
    fileName = ascii[1];
  }
  return { blob, fileName };
}

/** Visualização embutida do PDF: carrega o arquivo, mostra no iframe e permite baixar. */
export function PdfPane({ id, title, fileName }: { id: string; title: string; fileName?: string | null }) {
  const fileQuery = useGetTimesheetFile(id, { query: { queryKey: getGetTimesheetFileQueryKey(id), enabled: Boolean(id), retry: false } });
  const [url, setUrl] = useState('');
  const status = (fileQuery.error as { status?: number } | null)?.status;
  useEffect(() => {
    if (!fileQuery.data) return;
    const objectUrl = URL.createObjectURL(fileQuery.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [fileQuery.data]);
  const name = fileName || `folha-${id}.pdf`;
  const download = () => {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  return <div className="pdf-pane" data-testid={`pdf-pane-${id}`}>
    <div className="pdf-toolbar">
      <span className="pdf-meta">{name}</span>
      {url && <div className="row-actions">
        <a className="text-action" href={url} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>
        <button type="button" className="button secondary" onClick={download} data-testid={`button-download-pdf-${id}`}>Baixar PDF</button>
      </div>}
    </div>
    {fileQuery.isLoading && <LoadingTable rows={5}/>}
    {fileQuery.isError && <div className="empty" role="alert" data-testid="pdf-error">
      <AlertCircle/>
      <strong>Não foi possível localizar o PDF deste registro.</strong>
      <p>{errorMessage(fileQuery.error)}</p>
      {status === 404 && <p>O arquivo pode ter sido movido ou removido do armazenamento. Confira os dados na revisão e tente novamente.</p>}
      <button type="button" className="button secondary" onClick={() => void fileQuery.refetch()}>Tentar novamente</button>
    </div>}
    {url && <iframe title={`PDF de ${title}`} src={url} className="pdf-frame" data-testid="pdf-frame"/>}
    {!fileQuery.isLoading && !fileQuery.isError && !url && <p className="footer-note">Preparando a visualização…</p>}
  </div>;
}

export function PdfViewerModal({ id, title, fileName, onClose }: { id: string; title: string; fileName?: string | null; onClose: () => void }) {
  return <Modal title="PDF da folha" intro={`${title} · ${fileName || id}`} wide onClose={onClose}>
    <PdfPane id={id} title={title} fileName={fileName}/>
    <div className="modal-actions">
      <button type="button" className="button ghost" onClick={onClose}>Fechar</button>
    </div>
  </Modal>;
}

export function GeneratedPdfModal({ url, fileName, employee, competency, onClose }: { url: string; fileName: string; employee: string; competency: string; onClose: () => void }) {
  const download = () => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };
  return <Modal title="Folha gerada em PDF" intro={`${employee} · ${competencyLabel(competency)} · ${fileName}`} wide onClose={onClose}>
    <iframe title={`PDF de ${employee}`} src={url} className="pdf-frame" data-testid="generated-pdf-frame"/>
    <div className="modal-actions">
      <a className="button secondary" href={url} target="_blank" rel="noopener noreferrer">Abrir em nova aba</a>
      <button type="button" className="button" onClick={download} data-testid="button-download-generated">Baixar PDF</button>
      <button type="button" className="button ghost" onClick={onClose}>Fechar</button>
    </div>
  </Modal>;
}

/**
 * Geração real de PDF (não DOCX), reaproveitada em Folhas de Ponto e no
 * Calendário. A competência é escolhida pelo operador e o calendário daquela
 * competência entra no documento. O resultado abre no visualizador e pode ser
 * baixado com o nome oficial.
 */
