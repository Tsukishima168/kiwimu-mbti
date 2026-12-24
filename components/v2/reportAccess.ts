import type { V2VariantReport } from '../../data/v2VariantReports.generated';

export type PaidReportBundle = {
  report: V2VariantReport;
  oppositeReport: V2VariantReport | null;
  // Set by the server only for a free promo grant; absent for paid access.
  access?: 'promo';
};

export class ReportAccessError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

// Read-only retries always verify the existing purchase; they never create an order.
export async function requestPaidReport(fullType: string, headers: Record<string, string>): Promise<PaidReportBundle> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch('/api/v2/report', {
      method: 'POST', credentials: 'same-origin', headers,
      body: JSON.stringify({ mbtiType: fullType }), signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ReportAccessError(response.status, typeof payload?.code === 'string' ? payload.code : 'REPORT_ACCESS_FAILED');
    }
    if (!payload?.ok || payload?.data?.report?.fullCode !== fullType) {
      throw new ReportAccessError(502, 'REPORT_ACCESS_FAILED');
    }
    return payload.data as PaidReportBundle;
  } finally {
    clearTimeout(timeout);
  }
}

export function reportAccessFailure(error: unknown): { status: 'denied' | 'error'; message: string } {
  if (error instanceof ReportAccessError && (error.status === 401 || error.status === 403)) {
    return {
      status: 'denied',
      message: error.status === 401
        ? '登入已失效，請重新登入取得報告時的帳號。已付過款的不需要重付。'
        : '買過或免費解鎖過的報告，用當時的帳號登入就能讀，不需要重付；當時沒登入就付款的，請用原本付款的手機或電腦開啟。',
    };
  }
  return { status: 'error', message: '完整報告暫時無法載入，請重新載入。你的解鎖紀錄會保留，不需要重新付款。' };
}
