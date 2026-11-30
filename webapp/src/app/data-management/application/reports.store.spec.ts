import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { ReportsStore } from './reports.store';

const API = environment.apiBaseUrl;
const report = (status: string) => ({
  id: 'rep-9', reportType: 'WEEKLY', periodStart: '2026-10-05T00:00:00', periodEnd: '2026-10-11T23:59:59', status,
  generatedAt: status === 'GENERATED' ? '2026-10-07T09:50:02' : null, totalRecords: status === 'GENERATED' ? 505 : 0,
  summary: status === 'GENERATED' ? { attendanceRate: 77.5, accessGranted: 104, accessDenied: 17, peakHour: '09:00', readersWithIncidents: 7 } : null,
  requestedBy: 'usr-1',
});

describe('ReportsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  });
  afterEach(() => vi.useRealTimers());

  it('pide el reporte (202) y consulta GET /reports/{id} hasta que queda GENERATED', async () => {
    const store = TestBed.inject(ReportsStore);
    const http = TestBed.inject(HttpTestingController);

    const pending = store.generate('WEEKLY');
    const post = http.expectOne(`${API}/reports/weekly`);
    expect(post.request.body).toEqual({});
    post.flush(report('GENERATING'), { status: 202, statusText: 'Accepted' });
    const result = await pending;
    expect(result.ok).toBe(true);
    expect(store.reports()[0].isGenerating()).toBe(true);

    await vi.advanceTimersByTimeAsync(1000);
    http.expectOne(`${API}/reports/rep-9`).flush({ report: report('GENERATED'), days: [] });
    await vi.advanceTimersByTimeAsync(0);

    expect(store.reports()[0].isGenerated()).toBe(true);
    expect(store.reports()[0].summary?.attendanceRate).toBe(77.5);
    await vi.advanceTimersByTimeAsync(5000);
    http.verify();
  });

  it('envía el periodo solo si vienen las dos fechas, y devuelve el error de la API', async () => {
    const store = TestBed.inject(ReportsStore);
    const http = TestBed.inject(HttpTestingController);
    const pending = store.generate('MONTHLY', '2026-10-10', '2026-10-01');
    const post = http.expectOne(`${API}/reports/monthly`);
    expect(post.request.body).toEqual({ periodStart: '2026-10-10', periodEnd: '2026-10-01' });
    post.flush({ code: 'INVALID_PERIOD' }, { status: 400, statusText: 'Bad Request' });
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problem.code).toBe('INVALID_PERIOD');
  });
});
