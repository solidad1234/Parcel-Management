# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import getdate


def execute(filters=None):
	filters = filters or {}
	columns = get_columns()
	data = get_data(filters)
	return columns, data


def get_columns():
	return [
		{"label": _("Invoice"),           "fieldname": "invoice",           "fieldtype": "Link",    "options": "Sales Invoice", "width": 150},
		{"label": _("Posting Date"),      "fieldname": "posting_date",      "fieldtype": "Date",                                "width": 100},
		{"label": _("Parcel #"),          "fieldname": "parcel_reference",  "fieldtype": "Link",    "options": "Parcel",        "width": 140},
		{"label": _("Customer"),          "fieldname": "customer",          "fieldtype": "Link",    "options": "Customer",      "width": 150},
		{"label": _("Origin Branch"),     "fieldname": "origin_branch",     "fieldtype": "Data",                                "width": 130},
		{"label": _("Destination"),       "fieldname": "destination_branch","fieldtype": "Data",                                "width": 130},
		{"label": _("Amount (KES)"),      "fieldname": "grand_total",       "fieldtype": "Currency",                            "width": 120},
		{"label": _("Invoice Status"),    "fieldname": "invoice_status",    "fieldtype": "Data",                                "width": 100},
		{"label": _("Payment Mode"),      "fieldname": "payment_mode",      "fieldtype": "Data",                                "width": 120},
		{"label": _("Payment Status"),    "fieldname": "payment_status",    "fieldtype": "Data",                                "width": 110},
		{"label": _("Outstanding (KES)"), "fieldname": "outstanding_amount","fieldtype": "Currency",                            "width": 120},
	]


def get_data(filters):
	"""
	Pull parcel invoices by joining on the remarks field for backward compatibility,
	and also on parcel_reference custom field when it exists.
	"""
	conditions = ["si.docstatus = 1"]
	values = {}

	if filters.get("from_date"):
		conditions.append("si.posting_date >= %(from_date)s")
		values["from_date"] = getdate(filters["from_date"])

	if filters.get("to_date"):
		conditions.append("si.posting_date <= %(to_date)s")
		values["to_date"] = getdate(filters["to_date"])

	if filters.get("invoice_status"):
		conditions.append("si.status = %(invoice_status)s")
		values["invoice_status"] = filters["invoice_status"]

	if filters.get("origin_branch"):
		conditions.append("p.origin_branch = %(origin_branch)s")
		values["origin_branch"] = filters["origin_branch"]

	if filters.get("destination_branch"):
		conditions.append("p.destination_branch = %(destination_branch)s")
		values["destination_branch"] = filters["destination_branch"]

	# Detect whether parcel_reference column exists on tabSales Invoice
	has_custom_field = frappe.db.has_column("Sales Invoice", "parcel_reference")

	if has_custom_field:
		parcel_join_condition = "p.name = si.parcel_reference"
		parcel_filter = "si.parcel_reference IS NOT NULL AND si.parcel_reference != ''"
	else:
		# Fall back to remarks-based identification until column is created
		parcel_join_condition = "p.sales_invoice = si.name"
		parcel_filter = "si.remarks LIKE 'Auto-generated from Parcel%'"

	conditions.append(f"({parcel_filter})")

	if filters.get("payment_status"):
		conditions.append("p.payment_status = %(payment_status)s")
		values["payment_status"] = filters["payment_status"]

	where = " AND ".join(conditions)

	rows = frappe.db.sql(f"""
		SELECT
			si.name            AS invoice,
			si.posting_date,
			p.name             AS parcel_reference,
			si.customer,
			p.origin_branch,
			p.destination_branch,
			si.grand_total,
			si.status          AS invoice_status,
			COALESCE(sip.mode_of_payment, p.payment_mode) AS payment_mode,
			p.payment_status,
			si.outstanding_amount
		FROM `tabSales Invoice` si
		JOIN `tabParcel` p ON {parcel_join_condition}
		LEFT JOIN `tabSales Invoice Payment` sip ON sip.parent = si.name
		WHERE {where}
		ORDER BY si.posting_date DESC
	""", values, as_dict=True)

	return rows
