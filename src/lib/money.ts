// Money utilities - all calculations in cents to avoid floating point issues

export function dollarsToCents(dollars: number): number {
    return Math.round(dollars * 100);
}

export function centsToDollars(cents: number): number {
    return cents / 100;
}

export function formatCurrency(cents: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
    }).format(centsToDollars(cents));
}

export function formatRate(cents: number): string {
    return centsToDollars(cents).toFixed(2);
}

export function calculateLineItemAmount(rateCents: number, qty: number): number {
    return Math.round(rateCents * qty);
}

export function calculateInvoiceTotals(items: { rate_cents: number; qty: number }[]) {
    const subtotal_cents = items.reduce(
        (sum, item) => sum + calculateLineItemAmount(item.rate_cents, item.qty),
        0
    );

    return {
        subtotal_cents,
        total_cents: subtotal_cents,
        balance_due_cents: subtotal_cents,
    };
}
