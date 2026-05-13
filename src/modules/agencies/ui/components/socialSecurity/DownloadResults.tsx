/**
 * @file DownloadResults.tsx
 *
 * Pantalla final del wizard de Seguridad Social. Muestra una tarjeta por
 * cada informe disponible con dos acciones:
 *   - Visualizar (abre el PDF en una nueva pestaña).
 *   - Descargar (fuerza la descarga conservando el filename del backend).
 *
 * Reutilizable para cualquier flujo que devuelva una lista de archivos
 * descargables: se le pasa `reports` y opcionalmente personalizaciones
 * de textos.
 *
 * @module modules/agencies/ui/components/socialSecurity
 */
import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
} from 'lucide-react';

import { Button } from '@/shadcn/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';
import { scraperClient } from '@/modules/agencies/infrastructure/api/scraperClient';
import {
  describeError,
  triggerBlobDownload,
} from '@/modules/agencies/ui/lib/formatters';

export interface DownloadableReport {
  /** Identificador estable. */
  key: string;
  /** Título visible. */
  title: string;
  /** Descripción corta. */
  description: string;
  /** Path relativo al scraper (p. ej. "/bases/download/abc"). */
  downloadPath: string;
}

export interface DownloadResultsProps {
  /** Título principal de la sección. */
  heading?: string;
  /** Subtítulo informativo. */
  subheading?: string;
  /** Lista de informes a mostrar. */
  reports: DownloadableReport[];
  /** Botón "Hacer otra consulta": si no se pasa, no se renderiza. */
  onRestart?: () => void;
  /** Botón "Volver al inicio": si no se pasa, no se renderiza. */
  onBackHome?: () => void;
}

export function DownloadResults({
  heading = '¡Listo! Documentos disponibles',
  subheading = 'Puede visualizar o descargar cada documento. Los enlaces se abren en una nueva pestaña.',
  reports,
  onRestart,
  onBackHome,
}: DownloadResultsProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
        <div>
          <h2 className="text-base font-semibold text-foreground">{heading}</h2>
          <p className="text-sm text-muted-foreground">{subheading}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {reports.map((report) => (
          <ReportCard key={report.key} report={report} />
        ))}
      </div>

      {(onRestart || onBackHome) && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">
          {onRestart && (
            <Button variant="outline" onClick={onRestart}>
              Hacer otra consulta
            </Button>
          )}
          {onBackHome && (
            <Button variant="default" onClick={onBackHome}>
              Volver al inicio
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Tarjeta individual de un informe descargable. Mantiene su propio
 * estado de "descargando" para no bloquear al resto de tarjetas.
 */
function ReportCard({ report }: { report: DownloadableReport }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleView = (): void => {
    // Abrimos directamente en una nueva pestaña; el navegador renderizará el
    // PDF si el viewer integrado está disponible, o lo descargará si no.
    const absoluteUrl = scraperClient.resolveUrl(report.downloadPath);
    window.open(absoluteUrl, '_blank', 'noopener,noreferrer');
  };

  const handleDownload = async (): Promise<void> => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const { blob, filename } = await scraperClient.getBlob(
        report.downloadPath
      );
      const finalName =
        filename ?? `${report.key || 'documento'}.pdf`;
      triggerBlobDownload(blob, finalName);
    } catch (err) {
      setDownloadError(describeError(err));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-4 w-4 text-primary" aria-hidden />
          {report.title}
        </CardTitle>
        <CardDescription>{report.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleView}
            disabled={downloading}
          >
            <ExternalLink className="h-4 w-4" />
            Visualizar
          </Button>
          <Button size="sm" onClick={handleDownload} disabled={downloading}>
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading ? 'Descargando…' : 'Descargar'}
          </Button>
        </div>
        {downloadError && (
          <p
            role="alert"
            className="text-xs font-medium text-destructive"
          >
            {downloadError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
