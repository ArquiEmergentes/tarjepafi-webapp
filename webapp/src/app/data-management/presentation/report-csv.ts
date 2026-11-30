import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { AppLanguage, LanguageService } from '../../shared/application/language.service';
import { Report, ReportDay } from '../domain/model/report.entity';

/** Cómo se escribe el CSV: textos traducidos y el formato que Excel espera en cada idioma. */
export interface CsvFormat {
  language: AppLanguage;
  t: (key: string) => string;
}

/**
 * Excel en español separa las columnas con `;` y usa coma decimal; en inglés, `,` y punto decimal.
 * Con el separador equivocado Excel deja todo en la primera columna.
 */
const SEPARATOR: Record<AppLanguage, string> = { es: ';', en: ',' };

/** Comillas solo si el valor trae comillas, saltos de línea o el separador de ese idioma. */
const escape = (value: unknown, separator: string): string => {
  const text = value === null || value === undefined ? '' : String(value);
  return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** `yyyy-MM-dd…` → `dd/MM/yyyy` (es) o `yyyy-MM-dd` (en), sin pasar por zonas horarias. */
function formatDate(value: string | null, language: AppLanguage): string {
  if (!value) return '';
  const [y, m, d] = value.slice(0, 10).split('-');
  return language === 'es' ? `${d}/${m}/${y}` : `${y}-${m}-${d}`;
}

function formatDateTime(value: string | null, language: AppLanguage): string {
  return value ? `${formatDate(value, language)} ${value.slice(11, 16)}` : '';
}

function formatNumber(value: number | null | undefined, language: AppLanguage): string {
  if (value === null || value === undefined) return '';
  const text = String(Math.round(value * 10) / 10);
  return language === 'es' ? text.replace('.', ',') : text;
}

/**
 * CSV del reporte armado en el navegador con el `summary` y los `days` que devuelve la API.
 * Encabezado con el tipo y el periodo, una fila por día con actividad, el total y los indicadores del periodo.
 */
export function reportToCsv(report: Report, days: ReportDay[], format: CsvFormat): string {
  const { language: lang, t } = format;
  const s = report.summary;
  const rows: unknown[][] = [
    [t('reports.csv.title'), t(`reports.types.${report.reportType}`)],
    [t('reports.columns.period'), `${formatDate(report.periodStart, lang)} - ${formatDate(report.periodEnd, lang)}`],
    [t('reports.columns.generatedAt'), formatDateTime(report.generatedAt, lang)],
    [t('reports.csv.records'), report.totalRecords],
    [],
    [t('reports.csv.byDay')],
    [t('reports.daily.date'), t('reports.csv.readings'), t('reports.csv.attendance'), t('reports.kpis.granted'), t('reports.kpis.denied')],
    ...days.map((d) => [
      formatDate(d.date, lang),
      d.readings,
      formatNumber(d.attendanceRate, lang),
      d.accessGranted,
      d.accessDenied,
    ]),
    [
      t('reports.csv.total'),
      days.reduce((n, d) => n + d.readings, 0),
      formatNumber(s?.attendanceRate, lang),
      s?.accessGranted ?? 0,
      s?.accessDenied ?? 0,
    ],
    [],
    [t('reports.kpis.peakHour'), s?.peakHour ?? '—'],
    [t('reports.kpis.incidents'), s?.readersWithIncidents ?? 0],
    [],
    [t('reports.csv.note')],
  ];
  // BOM para que Excel abra los acentos correctamente.
  const sep = SEPARATOR[lang];
  return '﻿' + rows.map((r) => r.map((v) => escape(v, sep)).join(sep)).join('\r\n');
}

export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Descarga el CSV de un reporte en el idioma activo (lo usan la lista y el detalle de reportes). */
@Injectable({ providedIn: 'root' })
export class ReportCsvExporter {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  download(report: Report, days: ReportDay[]): void {
    const format: CsvFormat = { language: this.language.language(), t: (key) => this.translate.instant(key) };
    const type = this.translate.instant(`reports.types.${report.reportType}`).toLowerCase();
    downloadCsv(`tarjepafi-${type}-${report.periodStart.slice(0, 10)}.csv`, reportToCsv(report, days, format));
  }
}
