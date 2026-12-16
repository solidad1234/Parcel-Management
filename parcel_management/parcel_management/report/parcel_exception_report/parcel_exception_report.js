// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Parcel Exception Report"] = {
	filters: [
		{
			fieldname: "from_date",
			label: __("From Date"),
			fieldtype: "Date",
			default: frappe.datetime.month_start(),
		},
		{
			fieldname: "to_date",
			label: __("To Date"),
			fieldtype: "Date",
			default: frappe.datetime.get_today(),
		},
		{
			fieldname: "status",
			label: __("Status"),
			fieldtype: "Select",
			options: "\nReturned\nLost\nDamaged\nUnclaimed",
		},
		{
			fieldname: "destination_branch",
			label: __("Branch"),
			fieldtype: "Link",
			options: "Parcel Branch",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "status" && data) {
			const colors = { "Returned": "orange", "Lost": "red", "Damaged": "red", "Unclaimed": "grey" };
			const c = colors[data.status] || "grey";
			value = `<span class="indicator-pill ${c}">${data.status}</span>`;
		}
		if (column.fieldname === "days_in_status" && data) {
			const days = data.days_in_status || 0;
			const color = days > 30 ? "red" : days > 7 ? "orange" : "inherit";
			value = `<span style="color:${color};font-weight:bold">${days}</span>`;
		}
		return value;
	},
};
