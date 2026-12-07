// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Parcel Expense Report"] = {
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
			fieldname: "voucher_type",
			label: __("Voucher Type"),
			fieldtype: "Select",
			options: "\nPurchase Invoice\nJournal Entry",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "voucher_type" && data) {
			const color = data.voucher_type === "Purchase Invoice" ? "blue" : "orange";
			value = `<span class="indicator-pill ${color}">${data.voucher_type}</span>`;
		}
		return value;
	},
};
