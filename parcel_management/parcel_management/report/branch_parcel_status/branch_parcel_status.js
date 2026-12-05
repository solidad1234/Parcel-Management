// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Branch Parcel Status"] = {
	filters: [
		{
			fieldname: "from_date",
			label: __("From Date"),
			fieldtype: "Date",
			default: frappe.datetime.get_today(),
		},
		{
			fieldname: "to_date",
			label: __("To Date"),
			fieldtype: "Date",
			default: frappe.datetime.get_today(),
		},
		{
			fieldname: "branch",
			label: __("Branch"),
			fieldtype: "Link",
			options: "Parcel Branch",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "unclaimed" && data && data.unclaimed > 0) {
			value = `<span style="color:red;font-weight:bold">${data.unclaimed}</span>`;
		}
		if (column.fieldname === "ready" && data && data.ready > 0) {
			value = `<span style="color:#e6b800;font-weight:bold">${data.ready}</span>`;
		}
		return value;
	},
};
