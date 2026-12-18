import { formatInrAmount, type ComputedKhataLedger } from '../utils/khataSplit';

interface HisabReceiptSurfaceProps {
  ledger: ComputedKhataLedger;
  upiId?: string;
  dateLabel?: string;
  fixedExportWidth?: boolean;
}

function getDefaultReceiptDateLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return 'Today';
  }
}

const BARCODE_WIDTHS = [
  2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 2, 2, 1, 1, 3, 1, 2, 1, 2, 3, 1,
];

function ReceiptSawtoothEdge({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 380 10"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block h-[10px] w-full ${flip ? 'rotate-180' : ''}`}
    >
      <path
        d="M0 10 L10 0 L20 10 L30 0 L40 10 L50 0 L60 10 L70 0 L80 10 L90 0 L100 10 L110 0 L120 10 L130 0 L140 10 L150 0 L160 10 L170 0 L180 10 L190 0 L200 10 L210 0 L220 10 L230 0 L240 10 L250 0 L260 10 L270 0 L280 10 L290 0 L300 10 L310 0 L320 10 L330 0 L340 10 L350 0 L360 10 L370 0 L380 10 Z"
        fill="#FFFEFA"
      />
    </svg>
  );
}

export function HisabReceiptSurface({
  ledger,
  upiId = '',
  dateLabel,
  fixedExportWidth = false,
}: HisabReceiptSurfaceProps) {
  const displayDate = dateLabel || getDefaultReceiptDateLabel();
  const cleanUpi = upiId.trim();
  const peopleCount = ledger.participantsAll.length || ledger.personSummaries.length || 1;

  return (
    <div
      style={fixedExportWidth ? { width: '380px' } : undefined}
      className={`${
        fixedExportWidth ? 'w-[380px]' : 'mx-auto w-full max-w-[380px]'
      } bg-[#FAF9F6] font-mono text-[#18181B] tabular-nums select-none`}
    >
      <ReceiptSawtoothEdge />

      <div className="border-x border-[#E4E2DD] bg-[#FFFEFA] px-5 py-5 text-[#18181B]">
        {/* Receipt Header */}
        <header className="text-center">
          <h3 className="text-[18px] font-extrabold tracking-[0.14em] text-[#18181B] uppercase">
            HISAB RECEIPT
          </h3>
          <p className="mt-1 text-[11px] font-semibold tracking-[0.12em] text-[#57534E] uppercase">
            GROUP EXPENSE SUMMARY
          </p>
          <p className="mt-1 text-[11px] text-[#78716C]">
            {displayDate} · {peopleCount} {peopleCount === 1 ? 'person' : 'people'}
          </p>
        </header>

        <div className="my-4 border-t border-dashed border-[#A8A29E]" />

        {/* Expenses Breakdown */}
        <section aria-label="Expenses breakdown">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold tracking-wider text-[#78716C] uppercase">
            <span>ITEM / PAID BY</span>
            <span>AMOUNT</span>
          </div>

          {ledger.expenseBreakdowns.length > 0 ? (
            <ul className="space-y-2 text-[12px]">
              {ledger.expenseBreakdowns.map(({ item }) => {
                const entryType = item.type ?? 'expense';
                const isRefund = entryType === 'refund';
                const isDirectPay = entryType === 'settlement';
                const isDeposit = entryType === 'deposit';
                const amountDisplay = isRefund
                  ? `−${formatInrAmount(item.amount)}`
                  : formatInrAmount(item.amount);
                const roleTag = isRefund
                  ? 'Refund'
                  : isDirectPay
                    ? 'Direct'
                    : isDeposit
                      ? 'Advance'
                      : null;

                return (
                  <li key={item.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#18181B]">
                        {item.title || item.description}
                      </p>
                      <p className="text-[11px] text-[#57534E]">
                        {isRefund
                          ? `Rec'd by ${item.paid_by}`
                          : isDirectPay
                            ? `${item.paid_by} → ${item.included_participants[0] || 'Member'}`
                            : `Paid by ${item.paid_by}`}
                        {roleTag ? ` (${roleTag})` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-right font-bold tabular-nums ${
                        isRefund ? 'text-[#991B1B]' : 'text-[#18181B]'
                      }`}
                    >
                      {amountDisplay}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[12px] text-[#57534E]">Direct settlement ledger</p>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-dotted border-[#D6D3CD] pt-2 text-[13px] font-bold text-[#18181B]">
            <span>TOTAL GROUP SPEND</span>
            <span className="text-right tabular-nums">
              {formatInrAmount(ledger.totalGroupSpendInr)}
            </span>
          </div>
        </section>

        <div className="my-4 border-t border-dashed border-[#A8A29E]" />

        {/* Net Settlements (Who Owes Whom) */}
        <section aria-label="Net settlements">
          <p className="mb-2.5 text-[11px] font-bold tracking-wider text-[#57534E] uppercase">
            WHO OWES WHOM
          </p>

          {ledger.settlements.length > 0 ? (
            <ul className="space-y-2">
              {ledger.settlements.map((row) => (
                <li
                  key={row.id}
                  className="flex items-baseline justify-between gap-2 text-[13px] font-bold"
                >
                  <span className="min-w-0 truncate text-[#18181B]">
                    {row.payer} → {row.payee}
                    {row.settled ? ' [PAID]' : ''}
                  </span>
                  <span className="shrink-0 text-right font-extrabold text-[#15803D] tabular-nums">
                    {formatInrAmount(row.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12px] font-bold text-[#15803D]">
              ALL SETTLED — ZERO TRANSFERS DUE
            </p>
          )}

          {cleanUpi && (
            <div className="mt-3 rounded-[4px] border border-dashed border-[#D6D3CD] bg-[#FAF9F6] px-2.5 py-1.5 text-center text-[12px] font-semibold text-[#18181B] break-all">
              UPI: {cleanUpi}
            </div>
          )}
        </section>

        <div className="my-4 border-t border-dashed border-[#A8A29E]" />

        {/* Subtle Decorative Barcode & Footer */}
        <footer className="flex flex-col items-center gap-2 pt-0.5 text-center">
          <div className="flex h-7 items-stretch justify-center gap-[2px]" aria-hidden="true">
            {BARCODE_WIDTHS.map((w, idx) => (
              <span
                key={idx}
                style={{ width: `${w}px` }}
                className="block h-full bg-[#18181B]"
              />
            ))}
          </div>
          <p className="text-[10px] font-semibold tracking-wide text-[#57534E]">
            chat2action • zero login • hisab settled
          </p>
        </footer>
      </div>

      <ReceiptSawtoothEdge flip />
    </div>
  );
}
