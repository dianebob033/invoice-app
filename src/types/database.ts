// Database types

export interface Profile {
    id: string;
    business_name: string | null;
    address_line1: string | null;
    address_line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    country: string;
    phone: string | null;
    email: string | null;
    created_at: string;
    updated_at: string;
}

export interface Client {
    id: string;
    user_id: string;
    name: string;
    email: string | null;
    phone: string | null;
    address_line1: string | null;
    address_line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
    country: string;
    notes: string | null;
    created_at: string;
    updated_at: string;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export interface Invoice {
    id: string;
    user_id: string;
    client_id: string;
    invoice_number: string;
    invoice_date: string;
    due_terms: string;
    currency: string;
    subtotal_cents: number;
    total_cents: number;
    balance_due_cents: number;
    notes: string | null;
    status: InvoiceStatus;
    created_at: string;
    updated_at: string;
}

export interface InvoiceItem {
    id: string;
    invoice_id: string;
    position: number;
    description: string;
    rate_cents: number;
    qty: number;
    amount_cents: number;
    created_at: string;
}

export interface InvoicePdf {
    id: string;
    invoice_id: string;
    user_id: string;
    storage_path: string;
    sha256: string;
    generated_at: string;
}

// Extended types with relations
export interface InvoiceWithRelations extends Invoice {
    client?: Client;
    items?: InvoiceItem[];
    pdfs?: InvoicePdf[];
}

// Form data types
export interface ClientFormData {
    name: string;
    email?: string;
    phone?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
    notes?: string;
}

export interface InvoiceItemFormData {
    description: string;
    rate_cents: number;
    qty: number;
}

export interface InvoiceFormData {
    client_id: string;
    invoice_number: string;
    invoice_date: string;
    due_terms: string;
    currency: string;
    notes?: string;
    items: InvoiceItemFormData[];
}
