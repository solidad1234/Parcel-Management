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
	items_add(frm) { calculate_parcel_total(frm); },
	items_remove(frm) { calculate_parcel_total(frm); },
	validate(frm) { calculate_parcel_total(frm); },

	refresh(frm) {
		bind_live_item_pricing(frm);
		frm.trigger("set_status_color");
		frm.trigger("add_create_invoice_button");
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

	// ── Create Invoice (available any time, pre-paid or otherwise) ───
	add_create_invoice_button(frm) {
		// Show when: submitted, no invoice yet, not collected/cancelled
		if (frm.doc.docstatus !== 1) return;
		if (frm.doc.sales_invoice) return;  // already invoiced
		if (frm.doc.status === "Collected") return;  // collect button handles this

		const is_prepaid = frm.doc.payment_mode === "Pre-paid";

		frm.add_custom_button(__("Create Invoice"), () => {
			const d = new frappe.ui.Dialog({
				title: __("Create Invoice"),
				fields: [
					{
						fieldtype: "HTML",
						options: `<div class="alert alert-info" style="font-size:12px;margin-bottom:8px;">
							<b>${__("Parcel:")}</b> ${frm.doc.name} &nbsp;|&nbsp;
							<b>${__("Amount:")}</b> KES ${format_number(frm.doc.amount, null, 2)}
						</div>`,
					},
					{
						label: __("Payment Received"),
						fieldname: "payment_received",
						fieldtype: "Check",
						default: is_prepaid ? 1 : 0,
						description: is_prepaid
							? __("Pre-paid: tick if customer is paying now.")
							: __("Tick if payment is being collected at this point."),
					},
					{
						label: __("Mode of Payment"),
						fieldname: "mode_of_payment",
						fieldtype: "Link",
						options: "Mode of Payment",
						hidden: 1,
					},
					{
						label: __("Amount (KES)"),
						fieldname: "paid_amount",
						fieldtype: "Currency",
						default: frm.doc.amount,
						hidden: 1,
					},
				],
				primary_action_label: __("Create Invoice"),
				primary_action(values) {
					if (values.payment_received) {
						if (!values.mode_of_payment) {
							frappe.msgprint({ title: __("Required"), message: __("Please select Mode of Payment."), indicator: "red" });
							return;
						}
						if (!values.paid_amount || values.paid_amount <= 0) {
							frappe.msgprint({ title: __("Required"), message: __("Please enter a valid Amount."), indicator: "red" });
							return;
						}
					}
					d.hide();
					frappe.call({
						method: `${PARCEL_API}.create_invoice`,
						args: {
							parcel_name: frm.doc.name,
							payment_received: values.payment_received ? 1 : 0,
							mode_of_payment: values.mode_of_payment || "",
							paid_amount: values.paid_amount || 0,
						},
						callback(r) {
							if (r.message) {
								const paid = r.message.payment_status === "Paid";
								frappe.show_alert({
									message: __(
										"Invoice {0} created. Payment: {1}.",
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

			function toggle_payment_fields() {
				const checked = d.get_value("payment_received");
				d.set_df_property("mode_of_payment", "hidden", checked ? 0 : 1);
				d.set_df_property("paid_amount", "hidden", checked ? 0 : 1);
				d.refresh();
			}

			d.fields_dict.payment_received.$input.on("change", toggle_payment_fields);
			d.show();
			frappe.db.get_single_value("Parcel Settings", "default_mode_of_payment").then((mode) => {
				if (mode) d.set_value("mode_of_payment", mode);
			});
			setTimeout(toggle_payment_fields, 80);
		}, __("Actions"));
	},

	// ── Collect Parcel ───────────────────────────────────────────────
	add_collect_button(frm) {
		if (frm.doc.docstatus !== 1 || frm.doc.status !== "Ready for Pickup") return;

		const already_invoiced = !!frm.doc.sales_invoice;
		const already_paid = frm.doc.payment_status === "Paid";

		const d = new frappe.ui.Dialog({
			title: __("Collect Parcel"),
			fields: [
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
				...(already_paid ? [] : [
					{ fieldtype: "Section Break", label: __("Payment") },
					{
						label: __("Payment Received"),
						fieldname: "payment_received",
						fieldtype: "Check",
						default: 0,
						description: already_invoiced
							? __("Invoice exists. Tick to record payment against it.")
							: __("Tick to record payment and mark invoice as paid."),
					},
					{
						label: __("Mode of Payment"),
						fieldname: "mode_of_payment",
						fieldtype: "Link",
						options: "Mode of Payment",
						hidden: 1,
					},
					{
						label: __("Amount (KES)"),
						fieldname: "paid_amount",
						fieldtype: "Currency",
						default: frm.doc.amount,
						hidden: 1,
					},
				]),
			],
			primary_action_label: __("Confirm Collection"),
			primary_action(values) {
				if (values.collector_phone && !is_valid_ke_phone(values.collector_phone)) {
					frappe.msgprint({
						title: __("Invalid Phone Number"),
						message: __("Collector Phone '{0}' is not a valid Kenyan number.", [values.collector_phone]),
						indicator: "red",
					});
					return;
				}
				if (values.payment_received) {
					if (!values.mode_of_payment) {
						frappe.msgprint({ title: __("Required"), message: __("Please select Mode of Payment."), indicator: "red" });
						return;
					}
					if (!values.paid_amount || values.paid_amount <= 0) {
						frappe.msgprint({ title: __("Required"), message: __("Please enter a valid Amount."), indicator: "red" });
						return;
					}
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
									"Parcel collected. Invoice {0}. Payment: {1}.",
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

		if (!already_paid) {
			d.fields_dict.payment_received.$input.on("change", function () {
				const checked = d.get_value("payment_received");
				d.set_df_property("mode_of_payment", "hidden", checked ? 0 : 1);
				d.set_df_property("paid_amount", "hidden", checked ? 0 : 1);
				d.refresh();
			});
		}

		frm.add_custom_button(__("Collect Parcel"), () => {
			frappe.db.get_single_value("Parcel Settings", "default_mode_of_payment").then((mode) => {
				if (mode) d.set_value("mode_of_payment", mode);
				d.show();
			});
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

// Child table handlers must be registered with the parent form script so they
// run while users edit Parcel Item rows in the Parcel grid.
frappe.ui.form.on("Parcel Item", {
	qty(frm, cdt, cdn) { calculate_item_amount(frm, cdt, cdn); },
	rate(frm, cdt, cdn) { calculate_item_amount(frm, cdt, cdn); },
});

function calculate_item_amount(frm, cdt, cdn) {
	const row = locals[cdt][cdn];
	frappe.model.set_value(cdt, cdn, "amount", (row.qty || 0) * (row.rate || 0));
	calculate_parcel_total(frm);
}

function bind_live_item_pricing(frm) {
	const grid = frm.fields_dict.items && frm.fields_dict.items.grid;
	if (!grid) return;

	grid.wrapper
		.off("input.parcel_pricing", 'input[data-fieldname="qty"], input[data-fieldname="rate"]')
		.on("input.parcel_pricing", 'input[data-fieldname="qty"], input[data-fieldname="rate"]', function () {
			const fieldname = this.getAttribute("data-fieldname");
			const row_name = $(this).closest(".grid-row").attr("data-name");
			const row = row_name && locals["Parcel Item"] && locals["Parcel Item"][row_name];
			if (!row) return;

			const value = parseFloat(this.value);
			row[fieldname] = Number.isFinite(value) ? value : 0;
			row.amount = (row.qty || 0) * (row.rate || 0);

			const grid_row = grid.grid_rows_by_docname[row_name];
			if (grid_row) grid_row.refresh_field("amount");
			calculate_parcel_total(frm);
		});
}

function calculate_parcel_total(frm) {
	const total = (frm.doc.items || []).reduce(
		(sum, item) => sum + (item.qty || 0) * (item.rate || 0),
		0
	);
	frm.set_value("amount", total);
}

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
