// Copyright (c) 2026, Solidad Kimeu and contributors
// For license information, please see license.txt

const PARCEL_API = "parcel_management.parcel_management.doctype.parcel.parcel";

// ─── Validation helpers (client-side) ────────────────────────────────

function is_valid_ke_phone(phone) {
	phone = (phone || "").trim().replace(/[\s\-]/g, "");
	return /^(07\d{8}|\+2547\d{8}|2547\d{8}|01\d{8}|\+2541\d{8})$/.test(phone);
}

function is_valid_email(email) {
	return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test((email || "").trim());
}

// ─── Form events ─────────────────────────────────────────────────────

frappe.ui.form.on("Parcel", {
	refresh(frm) {
		frm.trigger("set_status_color");
		frm.trigger("add_collect_button");
		frm.trigger("add_view_invoice_button");
		frm.trigger("add_exception_buttons");
	},

	// Live validation on blur for each phone / email field
	sender_phone(frm) { validate_phone(frm, "sender_phone", __("Sender Phone")); },
	recipient_phone(frm) { validate_phone(frm, "recipient_phone", __("Recipient Phone")); },
	sender_email(frm) { validate_email(frm, "sender_email", __("Sender Email")); },
	recipient_email(frm) { validate_email(frm, "recipient_email", __("Recipient Email")); },

	// ── Status indicator ─────────────────────────────────────────────
	set_status_color(frm) {
		const colors = {
			"Received":               "blue",
			"Dispatched":             "orange",
			"In Transit":             "orange",
			"Arrived at Destination": "purple",
			"Ready for Pickup":       "yellow",
			"Collected":              "green",
			"Returned":               "red",
			"Lost":                   "red",
			"Damaged":                "red",
			"Unclaimed":              "grey",
		};
		if (frm.doc.status && colors[frm.doc.status]) {
			frm.page.set_indicator(frm.doc.status, colors[frm.doc.status]);
		}
	},

	// ── Collect Parcel ───────────────────────────────────────────────
	add_collect_button(frm) {
		if (frm.doc.docstatus !== 1 || frm.doc.status !== "Ready for Pickup") return;

		frm.add_custom_button(__("Collect Parcel"), () => {
			const d = new frappe.ui.Dialog({
				title: __("Collect Parcel"),
				fields: [
					// ── Collector details ──────────────────────────────
					{
						label: __("Collected By (Full Name)"),
						fieldname: "collected_by",
						fieldtype: "Data",
						reqd: 1,
					},
					{
						label: __("Collector Phone"),
						fieldname: "collector_phone",
						fieldtype: "Data",
						description: __("Format: 07XXXXXXXX or +2547XXXXXXXX"),
					},
					{
						label: __("Collector ID Number"),
						fieldname: "collector_id_number",
						fieldtype: "Data",
					},
					{ fieldtype: "Section Break", label: __("Payment") },
					// ── Payment toggle ─────────────────────────────────
					{
						label: __("Payment Received"),
						fieldname: "payment_received",
						fieldtype: "Check",
						default: 0,
					},
					{ fieldtype: "Column Break" },
					// placeholder to balance layout
					{ fieldtype: "HTML", fieldname: "spacer", options: "" },
					{ fieldtype: "Section Break", fieldname: "payment_section", label: "" },
					// ── Payment fields (shown only when checkbox ticked) ─
					{
						label: __("Mode of Payment"),
						fieldname: "mode_of_payment",
						fieldtype: "Link",
						options: "Mode of Payment",
						depends_on: "eval:doc.payment_received == 1",
						mandatory_depends_on: "eval:doc.payment_received == 1",
					},
					{ fieldtype: "Column Break" },
					{
						label: __("Amount (KES)"),
						fieldname: "paid_amount",
						fieldtype: "Currency",
						default: frm.doc.amount,
						depends_on: "eval:doc.payment_received == 1",
						mandatory_depends_on: "eval:doc.payment_received == 1",
					},
				],
				primary_action_label: __("Confirm Collection"),
				primary_action(values) {
					// Client-side phone validation
					if (values.collector_phone && !is_valid_ke_phone(values.collector_phone)) {
						frappe.msgprint({
							title: __("Invalid Phone Number"),
							message: __("Collector Phone '{0}' is not a valid Kenyan number.", [values.collector_phone]),
							indicator: "red",
						});
						return;
					}

					d.hide();

					frappe.call({
						method: `${PARCEL_API}.collect_parcel`,
						args: {
							parcel_name: frm.doc.name,
							collected_by: values.collected_by,
							collector_phone: values.collector_phone || "",
							collector_id_number: values.collector_id_number || "",
							payment_received: values.payment_received ? 1 : 0,
							mode_of_payment: values.mode_of_payment || "",
							paid_amount: values.paid_amount || 0,
						},
						callback(r) {
							if (r.message) {
								const paid = r.message.payment_status === "Paid";
								frappe.show_alert({
									message: __(
										"Parcel collected. Invoice {0} created. Payment: {1}.",
										[r.message.invoice, r.message.payment_status]
									),
									indicator: paid ? "green" : "orange",
								});
								frm.reload_doc();
							}
						},
					});
				},
			});
			d.show();
		}, __("Actions"));
	},

	// ── View Invoice shortcut (after collection) ────────────────────
	add_view_invoice_button(frm) {
		if (frm.doc.docstatus === 1 && frm.doc.sales_invoice) {
			frm.add_custom_button(__("View Invoice"), () => {
				frappe.set_route("Form", "Sales Invoice", frm.doc.sales_invoice);
			}, __("Actions"));
		}
	},

	// ── Exception status buttons ─────────────────────────────────────
	add_exception_buttons(frm) {
		const exception_states = ["Returned", "Lost", "Damaged"];
		const allowed_from = [
			"Received", "Dispatched", "In Transit",
			"Arrived at Destination", "Ready for Pickup",
		];

		if (frm.doc.docstatus !== 1 || !allowed_from.includes(frm.doc.status)) return;

		exception_states.forEach((state) => {
			frm.add_custom_button(__(state), () => {
				frappe.confirm(
					__("Set parcel status to <b>{0}</b>? This cannot be undone easily.", [state]),
					() => {
						frappe.call({
							method: "frappe.client.set_value",
							args: {
								doctype: "Parcel",
								name: frm.doc.name,
								fieldname: "status",
								value: state,
							},
							callback() { frm.reload_doc(); },
						});
					}
				);
			}, __("Mark As"));
		});
	},
});

// ─── Field-level validation helpers ──────────────────────────────────

function validate_phone(frm, fieldname, label) {
	const val = frm.doc[fieldname];
	if (!val) return;
	if (!is_valid_ke_phone(val)) {
		frm.set_df_property(fieldname, "description",
			`<span style="color:red">⚠ ${__("Invalid Kenyan number. Use 07XXXXXXXX or +2547XXXXXXXX.")}</span>`
		);
		frappe.show_alert({
			message: __("{0}: invalid Kenyan phone number.", [label]),
			indicator: "orange",
		}, 4);
	} else {
		frm.set_df_property(fieldname, "description", "");
	}
}

function validate_email(frm, fieldname, label) {
	const val = frm.doc[fieldname];
	if (!val) return; // email is optional
	if (!is_valid_email(val)) {
		frm.set_df_property(fieldname, "description",
			`<span style="color:red">⚠ ${__("Invalid email address.")}</span>`
		);
		frappe.show_alert({
			message: __("{0}: invalid email address.", [label]),
			indicator: "orange",
		}, 4);
	} else {
		frm.set_df_property(fieldname, "description", "");
	}
}
