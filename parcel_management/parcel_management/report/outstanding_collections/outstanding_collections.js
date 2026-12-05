// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Outstanding Collections"] = {
	filters: [
		{
			fieldname: "destination_branch",
			label: __("Destination Branch"),
			fieldtype: "Link",
			options: "Parcel Branch",
		},
		{
			fieldname: "customer",
			label: __("Customer"),
			fieldtype: "Link",
			options: "Customer",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "days_outstanding" && data) {
			const days = data.days_outstanding || 0;
			const color = days > 14 ? "red" : days > 7 ? "orange" : "inherit";
			value = `<span style="color:${color};font-weight:bold">${days}</span>`;
		}
		if (column.fieldname === "status" && data) {
			const colors = { "Collected": "green", "Ready for Pickup": "yellow" };
			const c = colors[data.status] || "grey";
			value = `<span class="indicator-pill ${c}">${data.status}</span>`;
		}
		return value;
	},
};
