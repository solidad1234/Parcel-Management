// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

// Filter the Parcel link field to only show submitted parcels that are
// available for dispatch: Received, Returned, or Damaged.
frappe.ui.form.on("Parcel Manifest Item", {
	parcel(frm, cdt, cdn) {
		// After selecting a parcel, refresh the parent form row
		// so fetch_from fields (sender, recipient, destination) populate.
		frm.refresh_field("parcels");
	},
});

// Apply get_query on the parcel field inside the child table grid
frappe.ui.form.on("Parcel Manifest", {
	refresh(frm) {
		frm.set_query("parcel", "parcels", function () {
			return {
				filters: [
					["docstatus", "=", 1],
					["status", "in", ["Received", "Returned", "Damaged"]],
				],
			};
		});
	},
});
