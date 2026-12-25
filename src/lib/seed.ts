import { sql, sqlOne } from "./db";
import { newId, newToken } from "./ids";

const TEMPLATES = [
  {
    name: "Month-End Bookkeeping",
    description: "Bank activity, receipts, and payroll files for a monthly close.",
    items: [
      { label: "Bank statements for the month", required: true },
      { label: "Credit card statements", required: true },
      { label: "Sales invoices issued", required: true },
      { label: "Expense receipts over the threshold", required: true },
      { label: "Payroll summary", required: false },
    ],
  },
  {
    name: "Tax Season Intake",
    description: "Core documents a bookkeeper or accountant needs before tax prep.",
    items: [
      { label: "Prior-year tax return", required: true },
      { label: "Photo ID", required: true },
      { label: "Income summaries (P&L or sales export)", required: true },
      { label: "Bank statements for the tax year", required: true },
      { label: "Loan or mortgage interest statements", required: false },
      { label: "Charitable donation receipts", required: false },
    ],
  },
  {
    name: "Website Content & Assets",
    description: "Copy, brand files, and photos a web designer needs to launch.",
    items: [
      { label: "Logo files (PNG)", required: true },
      { label: "Brand colours and fonts", required: true },
      { label: "Homepage and About copy", required: true },
      { label: "Product or service photos", required: true },
      { label: "Team headshots", required: false },
      { label: "Existing website login or export", required: false },
    ],
  },
];

function tinyPdf(label: string): Buffer {
  const text = `Demo file: ${label}`;
  return Buffer.from(
    `%PDF-1.1
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 144]/Contents 4 0 R>>endobj
4 0 obj<</Length ${text.length + 32}>>stream
BT /F1 12 Tf 24 80 Td (${text.replace(/[()]/g, "")}) Tj ET
endstream
endobj
trailer<</Root 1 0 R>>
%%EOF
`,
    "utf8",
  );
}

function tinyCsv(label: string): Buffer {
  return Buffer.from(`item,note\n${label},Demo sample row\n`, "utf8");
}

export async function seedWorkspaceIfEmpty(workspaceId: string): Promise<void> {
  const existing = await sqlOne<{ count: string | number }>(
    "select count(*)::int as count from templates where workspace_id = $1",
    [workspaceId],
  );
  if (Number(existing?.count ?? 0) > 0) return;

  const requestCount = await sqlOne<{ count: string | number }>(
    "select count(*)::int as count from requests where workspace_id = $1",
    [workspaceId],
  );
  if (Number(requestCount?.count ?? 0) > 0) return;

  for (const template of TEMPLATES) {
    const id = newId();
    await sql("insert into templates (id, workspace_id, name, description) values ($1, $2, $3, $4)", [
      id,
      workspaceId,
      template.name,
      template.description,
    ]);
    for (const [index, item] of template.items.entries()) {
      await sql(
        "insert into template_items (id, template_id, label, required, sort_order) values ($1, $2, $3, $4, $5)",
        [newId(), id, item.label, item.required, index],
      );
    }
  }

  await seedRequest({
    workspaceId,
    title: "Demo: Harborline Coffee Co. — Dec Month-End Books",
    client_name: "Harborline Coffee Co.",
    client_email: "books@harborline.example",
    due_date: "2026-12-31",
    template: TEMPLATES[0],
    uploads: [
      { index: 0, filename: "harborline-bank-dec-2026.pdf", mime: "application/pdf", content: tinyPdf("Bank statements") },
      { index: 1, filename: "harborline-card-dec-2026.csv", mime: "text/csv", content: tinyCsv("Credit card statements") },
      { index: 2, filename: "harborline-invoices-dec-2026.pdf", mime: "application/pdf", content: tinyPdf("Sales invoices") },
    ],
  });

  await seedRequest({
    workspaceId,
    title: "Demo: Brightleaf Studio — Website Launch Assets",
    client_name: "Brightleaf Studio",
    client_email: "hello@brightleaf.example",
    due_date: "2027-01-10",
    template: TEMPLATES[2],
    uploads: [],
  });

  await seedRequest({
    workspaceId,
    title: "Demo: Cedar & Pine Bakery — Tax Season Intake",
    client_name: "Cedar & Pine Bakery",
    client_email: "maya@cedarpine.example",
    due_date: "2027-01-31",
    template: TEMPLATES[1],
    uploads: TEMPLATES[1].items
      .filter((item) => item.required)
      .map((item, index) => ({
        index,
        filename: `cedar-pine-${index + 1}.pdf`,
        mime: "application/pdf",
        content: tinyPdf(item.label),
      })),
    markComplete: true,
  });
}

async function seedRequest(input: {
  workspaceId: string;
  title: string;
  client_name: string;
  client_email: string;
  due_date: string;
  template: (typeof TEMPLATES)[number];
  uploads: { index: number; filename: string; mime: string; content: Buffer }[];
  markComplete?: boolean;
}): Promise<void> {
  const requestId = newId();
  await sql(
    `insert into requests (id, workspace_id, token, title, client_name, client_email, due_date, status, marked_complete, reminders_stopped, is_demo)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)`,
    [
      requestId,
      input.workspaceId,
      newToken(),
      input.title,
      input.client_name,
      input.client_email,
      input.due_date,
      input.markComplete ? "complete" : input.uploads.length > 0 ? "partial" : "not_started",
      Boolean(input.markComplete),
      Boolean(input.markComplete),
    ],
  );
  const itemIds: string[] = [];
  for (const [index, item] of input.template.items.entries()) {
    const itemId = newId();
    itemIds.push(itemId);
    const uploaded = input.uploads.some((upload) => upload.index === index);
    await sql(
      "insert into request_items (id, request_id, label, required, sort_order, completed) values ($1, $2, $3, $4, $5, $6)",
      [itemId, requestId, item.label, item.required, index, uploaded],
    );
  }
  for (const upload of input.uploads) {
    await sql(
      `insert into uploads (id, workspace_id, item_id, request_id, filename, mime_type, size_bytes, content)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        newId(),
        input.workspaceId,
        itemIds[upload.index],
        requestId,
        upload.filename,
        upload.mime,
        upload.content.length,
        upload.content,
      ],
    );
  }
}
