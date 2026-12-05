// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

frappe.query_reports["Parcel Register"] = {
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
			fieldname: "status",
			label: __("Status"),
			fieldtype: "Select",
			options: "\nReceived\nDispatched\nIn Transit\nArrived at Destination\nReady for Pickup\nCollected\nReturned\nLost\nDamaged\nUnclaimed",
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
		{
			fieldname: "customer",
			label: __("Customer"),
			fieldtype: "Link",
			options: "Customer",
		},
	],

	formatter(value, row, column, data, default_formatter) {
		value = default_formatter(value, row, column, data);
		if (column.fieldname === "status" && data) {
			const colors = {
				"Received": "blue", "Dispatched": "orange", "In Transit": "orange",
				"Arrived at Destination": "purple", "Ready for Pickup": "yellow",
				"Collected": "green", "Returned": "red", "Lost": "red",
				"Damaged": "red", "Unclaimed": "grey",
			};
			const c = colors[data.status] || "grey";
			value = `<span class="indicator-pill ${c}">${data.status}</span>`;
		}
		if (column.fieldname === "payment_status" && data) {
			const c = data.payment_status === "Paid" ? "green" : "orange";
			value = `<span class="indicator-pill ${c}">${data.payment_status || "Unpaid"}</span>`;
		}
		return value;
	},
};
