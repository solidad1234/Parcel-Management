// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

const MANIFEST_API = "parcel_management.parcel_management.doctype.parcel_manifest.parcel_manifest";

frappe.ui.form.on("Parcel Manifest", {
	refresh(frm) {
		frm.trigger("add_dispatch_button");
		frm.trigger("add_update_status_button");
		frm.trigger("add_ready_for_pickup_button");
	},

	// ── Dispatch ──────────────────────────────────────────────────────
	add_dispatch_button(frm) {
		if (frm.doc.docstatus !== 1 || frm.doc.status !== "Draft") return;

		frm.add_custom_button(__("Dispatch"), () => {
			frappe.confirm(
				__("Confirm dispatch? This will set all parcels in this manifest to <b>Dispatched</b>."),
				() => {
					frappe.call({
						method: `${MANIFEST_API}.dispatch_manifest`,
						args: { manifest_name: frm.doc.name },
						callback(r) {
							if (r.message) {
								frappe.show_alert({ message: __("Manifest dispatched."), indicator: "green" });
								frm.reload_doc();
							}
						},
					});
				}
			);
		}, __("Actions"));
	},

	// ── Confirm arrival at branch ─────────────────────────────────────
	add_update_status_button(frm) {
		if (frm.doc.docstatus !== 1) return;
		if (!["Dispatched", "In Transit"].includes(frm.doc.status)) return;

		const pending_stops = (frm.doc.stops || [])
			.filter(s => s.status === "Pending")
			.sort((a, b) => a.stop_order - b.stop_order)
			.map(s => s.branch);

		if (!pending_stops.length) return;

		frm.add_custom_button(__("Update Arrival at Branch"), () => {
			frappe.prompt(
				[
					{
						label: __("Branch (Arriving At)"),
						fieldname: "branch",
						fieldtype: "Link",
						options: "Parcel Branch",
						reqd: 1,
						get_query() {
							return { filters: [["name", "in", pending_stops]] };
						},
					},
					{
						label: __("Confirm Arrival"),
						fieldname: "confirm",
						fieldtype: "Check",
						description: __("Tick to confirm vehicle has arrived at this branch."),
					},
				],
				(values) => {
					if (!values.confirm) {
						frappe.msgprint(__("Please tick 'Confirm Arrival' to proceed."));
						return;
					}
					frappe.call({
						method: `${MANIFEST_API}.update_arrival_at_branch`,
						args: { manifest_name: frm.doc.name, branch: values.branch },
						callback(r) {
							if (r.message) {
								frappe.show_alert({
									message: __(
										"Arrival confirmed at {0}. {1} parcel(s) set to 'Arrived at Destination'.",
										[values.branch, r.message.count]
									),
									indicator: "green",
								});
								frm.reload_doc();
							}
						},
					});
				},
				__("Confirm Arrival at Branch"),
				__("Update")
			);
		}, __("Actions"));
	},

	// ── Mark ready for pickup ─────────────────────────────────────────
	add_ready_for_pickup_button(frm) {
		if (frm.doc.docstatus !== 1) return;
		if (!["In Transit", "Arrived"].includes(frm.doc.status)) return;

		const arrived_branches = [...new Set(
			(frm.doc.stops || [])
				.filter(s => s.status === "Arrived")
				.map(s => s.branch)
		)];

		if (!arrived_branches.length) return;

		frm.add_custom_button(__("Mark Ready for Pickup"), () => {
			frappe.prompt(
				[
					{
						label: __("Branch"),
						fieldname: "branch",
						fieldtype: "Link",
						options: "Parcel Branch",
						reqd: 1,
						get_query() {
							return { filters: [["name", "in", arrived_branches]] };
						},
					},
				],
				(values) => {
					frappe.call({
						method: `${MANIFEST_API}.mark_ready_for_pickup`,
						args: { manifest_name: frm.doc.name, branch: values.branch },
						callback(r) {
							if (r.message) {
								frappe.show_alert({
									message: __(
										"{0} parcel(s) marked as 'Ready for Pickup' at {1}.",
										[r.message.count, values.branch]
									),
									indicator: "green",
								});
								frm.reload_doc();
							}
						},
					});
				},
				__("Mark Parcels Ready for Pickup"),
				__("Confirm")
			);
		}, __("Actions"));
	},
});
