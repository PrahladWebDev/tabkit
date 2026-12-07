// Business document types for DocGenerator.
export const DOCS = {
  invoice: { title: 'INVOICE', numLabel: 'Invoice no.', prefix: 'INV-', dates: [['issue', 'Issue date'], ['due', 'Due date']], prices: true, tax: true, discount: true, party: 'Bill to', notesLabel: 'Payment details / notes', pay: true },
  receipt: { title: 'RECEIPT', numLabel: 'Receipt no.', prefix: 'RC-', dates: [['issue', 'Date']], prices: true, tax: true, discount: false, party: 'Received from', notesLabel: 'Notes', method: true, paid: true },
  quote: { title: 'QUOTATION', numLabel: 'Quote no.', prefix: 'Q-', dates: [['issue', 'Date'], ['due', 'Valid until']], prices: true, tax: true, discount: true, party: 'Prepared for', notesLabel: 'Terms & notes' },
  bill: { title: 'BILL', numLabel: 'Bill no.', prefix: 'B-', dates: [['issue', 'Date']], prices: true, tax: true, discount: true, party: 'Customer', notesLabel: 'Notes' },
  'purchase-order': { title: 'PURCHASE ORDER', numLabel: 'PO no.', prefix: 'PO-', dates: [['issue', 'Order date'], ['due', 'Delivery by']], prices: true, tax: true, discount: false, party: 'Vendor', notesLabel: 'Shipping & notes' },
  'packing-slip': { title: 'PACKING SLIP', numLabel: 'Order no.', prefix: 'ORD-', dates: [['issue', 'Ship date']], prices: false, tax: false, discount: false, party: 'Ship to', notesLabel: 'Notes' },
  'expense-report': { title: 'EXPENSE REPORT', numLabel: 'Report no.', prefix: 'EXP-', dates: [['issue', 'Report date']], prices: true, tax: false, discount: false, party: 'Employee', notesLabel: 'Purpose / notes', expense: true },
}
