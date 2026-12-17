import { Download, Receipt } from 'lucide-react';
import { EmptyStateSection } from '../../../components/common';
import type { InvoiceRecord } from '../../../types';
import { formatEmptyCountLabel, PAGE_EMPTY_STATE_PRESETS } from '../../../utils';

interface InvoiceHistoryCardProps {
  invoices: InvoiceRecord[];
  onDownloadReceipt: (invoiceDate: string) => void;
}

export function InvoiceHistoryCard({ invoices, onDownloadReceipt }: InvoiceHistoryCardProps) {
  return (
    <section className="lg:col-span-7 rounded-xl bg-light-surface-card border border-light-outline-variant p-6 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-headline-sm text-light-on-surface">Invoice History</h2>
        <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
          {formatEmptyCountLabel(invoices.length, 'invoice')}
        </span>
      </div>

      {invoices.length === 0 ? (
        <EmptyStateSection
          compact
          showShortcuts={false}
          icon={<Receipt className="w-6 h-6" aria-hidden="true" />}
          title={PAGE_EMPTY_STATE_PRESETS.invoices.title}
          description={PAGE_EMPTY_STATE_PRESETS.invoices.description}
          primaryAction={{
            label: PAGE_EMPTY_STATE_PRESETS.invoices.primaryLabel,
            to: '/pricing',
          }}
          ariaLabel="Empty invoice history state"
          testId="invoices-empty-state"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant font-body text-label-sm text-light-on-surface-variant">
                <th className="pb-3 font-medium">Date</th>
                <th className="pb-3 font-medium">Description</th>
                <th className="pb-3 font-medium">Amount</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="font-body text-body-sm text-light-on-surface divide-y divide-light-outline-variant">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-3.5 tabular-nums whitespace-nowrap pr-3">{inv.date}</td>
                  <td className="py-3.5 pr-3">{inv.description}</td>
                  <td className="py-3.5 tabular-nums whitespace-nowrap pr-3">{inv.amount}</td>
                  <td className="py-3.5 pr-3">
                    <span className="rounded-full bg-pastel-mint px-2.5 py-0.5 text-label-sm text-success">
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDownloadReceipt(inv.date)}
                      className="inline-flex items-center gap-1 rounded-full bg-light-surface-container px-3 py-1 text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
