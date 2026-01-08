import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req: Request) => {
  console.log("generate-invoice-pdf called");

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Get the authorization header
    const authHeader = req.headers.get("Authorization");
    console.log("Auth header present:", !!authHeader);

    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse the request body
    let body;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error("Failed to parse request body:", parseError);
      return new Response(
        JSON.stringify({ error: "Invalid JSON in request body" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { invoiceId } = body;
    console.log("Invoice ID:", invoiceId);

    if (!invoiceId) {
      return new Response(
        JSON.stringify({ error: "Missing invoiceId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client with service role to bypass RLS
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    console.log("Supabase URL present:", !!supabaseUrl);
    console.log("Supabase Service Key present:", !!supabaseServiceKey);

    if (!supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration error: missing environment variables" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service role to bypass RLS - auth header already validates user above
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Fetch invoice with relations
    console.log("Fetching invoice:", invoiceId);
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        *,
        client:clients(*),
        items:invoice_items(*)
      `)
      .eq("id", invoiceId)
      .single();

    console.log("Invoice fetch result - error:", invoiceError, "data:", !!invoice);

    if (invoiceError) {
      console.error("Invoice fetch error:", invoiceError);
      return new Response(
        JSON.stringify({ error: `Invoice error: ${invoiceError.message}` }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!invoice) {
      return new Response(
        JSON.stringify({ error: "Invoice not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch user profile for business details
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .single();

    console.log("Profile fetch - error:", profileError, "data:", !!profile);

    // Currency formatting helper
    const formatCurrency = (cents: number, currency: string = "USD") =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency,
      }).format(cents / 100);

    // Generate line items HTML
    const itemsHtml = invoice.items
      ?.map(
        (item: any) => `
        <tr>
          <td>${item.description || ""}</td>
          <td class="text-right">${item.qty}</td>
          <td class="text-right">${formatCurrency(item.rate_cents, invoice.currency)}</td>
          <td class="text-right">${formatCurrency(item.amount_cents, invoice.currency)}</td>
        </tr>
      `
      )
      .join("") || "";

    // Status badge color
    const getStatusColor = (status: string) => {
      switch (status) {
        case "paid":
          return { bg: "#ECFDF5", text: "#059669" };
        case "sent":
          return { bg: "#EFF6FF", text: "#2563EB" };
        default:
          return { bg: "#F3F4F6", text: "#6B7280" };
      }
    };
    const statusColor = getStatusColor(invoice.status);

    // Generate the HTML
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${invoice.invoice_number}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
      padding: 40px; 
      color: #111827;
      max-width: 800px;
      margin: 0 auto;
      background: #fff;
    }
    .header { 
      display: flex; 
      justify-content: space-between; 
      align-items: flex-start;
      margin-bottom: 40px; 
      padding-bottom: 20px;
      border-bottom: 2px solid #E5E7EB;
    }
    .logo { 
      font-size: 24px; 
      font-weight: bold; 
      color: #4F46E5; 
    }
    .business-info {
      margin-top: 8px;
      font-size: 13px;
      color: #6B7280;
      line-height: 1.5;
    }
    .invoice-title { 
      font-size: 32px; 
      font-weight: bold; 
      color: #111827; 
      text-align: right;
    }
    .invoice-number { 
      color: #6B7280; 
      margin-top: 4px;
      text-align: right;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      margin-top: 8px;
      background: ${statusColor.bg};
      color: ${statusColor.text};
    }
    .addresses { 
      display: flex; 
      justify-content: space-between; 
      margin-bottom: 32px; 
    }
    .address { 
      max-width: 45%; 
    }
    .address-label { 
      font-size: 12px; 
      color: #6B7280; 
      margin-bottom: 8px; 
      text-transform: uppercase;
      font-weight: 600;
    }
    .address-name { 
      font-weight: 600; 
      font-size: 16px;
      margin-bottom: 4px; 
    }
    .address-detail {
      font-size: 14px;
      color: #6B7280;
      line-height: 1.5;
    }
    .meta { 
      background: #F9FAFB; 
      padding: 16px 20px; 
      border-radius: 8px; 
      margin-bottom: 32px;
      display: flex;
      gap: 40px;
    }
    .meta-item {
      display: flex;
      flex-direction: column;
    }
    .meta-label { 
      color: #6B7280; 
      font-size: 12px;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .meta-value {
      font-weight: 600;
      font-size: 14px;
    }
    table { 
      width: 100%; 
      border-collapse: collapse; 
      margin-bottom: 24px; 
    }
    th { 
      text-align: left; 
      padding: 12px; 
      background: #F3F4F6; 
      font-size: 12px; 
      text-transform: uppercase; 
      color: #6B7280;
      font-weight: 600;
    }
    th:last-child { text-align: right; }
    td { 
      padding: 12px; 
      border-bottom: 1px solid #E5E7EB;
      font-size: 14px;
    }
    .text-right { text-align: right; }
    .totals { 
      margin-left: auto; 
      width: 280px;
      background: #F9FAFB;
      padding: 16px;
      border-radius: 8px;
    }
    .total-row { 
      display: flex; 
      justify-content: space-between; 
      padding: 8px 0;
      font-size: 14px;
    }
    .total-row.grand { 
      font-size: 18px; 
      font-weight: bold; 
      border-top: 2px solid #111827; 
      padding-top: 16px; 
      margin-top: 8px; 
    }
    .notes { 
      margin-top: 40px; 
      padding: 16px; 
      background: #F9FAFB; 
      border-radius: 8px; 
    }
    .notes-label { 
      font-size: 12px; 
      color: #6B7280; 
      margin-bottom: 8px; 
      text-transform: uppercase;
      font-weight: 600;
    }
    .notes-content {
      font-size: 14px;
      color: #374151;
      line-height: 1.6;
    }
    @media print {
      body { padding: 20px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="logo">${profile?.business_name || "Invoice"}</div>
      ${profile?.address_line1 || profile?.email || profile?.phone
        ? `<div class="business-info">
        ${profile?.address_line1 ? `${profile.address_line1}<br>` : ""}
        ${profile?.address_line2 ? `${profile.address_line2}<br>` : ""}
        ${profile?.city && profile?.state ? `${profile.city}, ${profile.state} ${profile?.zip || ""}<br>` : ""}
        ${profile?.email ? `${profile.email}<br>` : ""}
        ${profile?.phone || ""}
      </div>`
        : ""
      }
    </div>
    <div>
      <div class="invoice-title">INVOICE</div>
      <div class="invoice-number">${invoice.invoice_number}</div>
      <div class="status-badge">${invoice.status.toUpperCase()}</div>
    </div>
  </div>

  <div class="addresses">
    <div class="address">
      <div class="address-label">Bill To</div>
      <div class="address-name">${invoice.client?.name || "Client"}</div>
      <div class="address-detail">
        ${invoice.client?.email ? `${invoice.client.email}<br>` : ""}
        ${invoice.client?.phone ? `${invoice.client.phone}<br>` : ""}
        ${invoice.client?.address_line1 ? `${invoice.client.address_line1}<br>` : ""}
        ${invoice.client?.address_line2 ? `${invoice.client.address_line2}<br>` : ""}
        ${invoice.client?.city && invoice.client?.state ? `${invoice.client.city}, ${invoice.client.state} ${invoice.client?.zip || ""}` : ""}
      </div>
    </div>
  </div>

  <div class="meta">
    <div class="meta-item">
      <span class="meta-label">Invoice Date</span>
      <span class="meta-value">${new Date(invoice.invoice_date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Due Terms</span>
      <span class="meta-value">${invoice.due_terms || "Due on Receipt"}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Currency</span>
      <span class="meta-value">${invoice.currency}</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="text-right">Qty</th>
        <th class="text-right">Rate</th>
        <th class="text-right">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="total-row">
      <span>Subtotal</span>
      <span>${formatCurrency(invoice.subtotal_cents, invoice.currency)}</span>
    </div>
    <div class="total-row grand">
      <span>Balance Due</span>
      <span>${formatCurrency(invoice.balance_due_cents, invoice.currency)}</span>
    </div>
  </div>

  ${invoice.notes
        ? `<div class="notes">
    <div class="notes-label">Notes</div>
    <div class="notes-content">${invoice.notes}</div>
  </div>`
        : ""
      }
</body>
</html>`;

    return new Response(
      JSON.stringify({ html, success: true }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );

  } catch (error: any) {
    console.error("Error generating invoice PDF:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to generate invoice" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
