// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Parcel Revenue Report"] = {
	filters: [
		{
			fieldname: "from_date",
			label: __("From Date"),
			fieldtype: "Date",
			default: frappe.datetime.month_start(),
			reqd: 1,
		},
		{
			fieldname: "to_date",
			label: __("To Date"),
			fieldtype: "Date",
			default: frappe.datetime.get_today(),
			reqd: 1,
		},
		{
			fieldname: "invoice_status",
			label: __("Invoice Status"),
			fieldtype: "Select",
			options: "\nPaid\nUnpaid\nOverdue\nReturn",
		},
		{
			fieldname: "payment_status",
			label: __("Payment Status"),
			fieldtype: "Select",
			options: "\nPaid\nUnpaid",
		},
		{
			fieldname: "origin_branch",
			label: __("Origin Branch"),
			fieldtype: "Link",
			options: "Parcel Branch",
		},
		{
			fieldname: "destination_branch",
			label: __("Destination Branch"),
			fieldtype: "Link",
			options: "Parcel Branch",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "payment_status" && data) {
			const c = data.payment_status === "Paid" ? "green" : "red";
			value = `<span class="indicator-pill ${c}">${data.payment_status || "Unpaid"}</span>`;
		}
		if (column.fieldname === "invoice_status" && data) {
			const map = { "Paid": "green", "Unpaid": "orange", "Overdue": "red" };
			const c = map[data.invoice_status] || "grey";
			value = `<span class="indicator-pill ${c}">${data.invoice_status}</span>`;
		}
		if (column.fieldname === "outstanding_amount" && data && data.outstanding_amount > 0) {
			value = `<span style="color:red">${value}</span>`;
		}
		return value;
	},
};
