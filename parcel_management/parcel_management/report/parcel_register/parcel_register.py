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
		{"label": _("Parcel #"),          "fieldname": "name",               "fieldtype": "Link",     "options": "Parcel",         "width": 140},
		{"label": _("Date"),              "fieldname": "creation",            "fieldtype": "Date",                                  "width": 100},
		{"label": _("Customer"),          "fieldname": "customer",            "fieldtype": "Link",     "options": "Customer",        "width": 150},
		{"label": _("Status"),            "fieldname": "status",              "fieldtype": "Data",                                  "width": 130},
		{"label": _("Payment Mode"),      "fieldname": "payment_mode",        "fieldtype": "Data",                                  "width": 120},
		{"label": _("Payment Status"),    "fieldname": "payment_status",      "fieldtype": "Data",                                  "width": 110},
		{"label": _("Sender"),            "fieldname": "sender_name",         "fieldtype": "Data",                                  "width": 130},
		{"label": _("Sender Phone"),      "fieldname": "sender_phone",        "fieldtype": "Data",                                  "width": 120},
		{"label": _("Recipient"),         "fieldname": "recipient_name",      "fieldtype": "Data",                                  "width": 130},
		{"label": _("Recipient Phone"),   "fieldname": "recipient_phone",     "fieldtype": "Data",                                  "width": 120},
		{"label": _("Origin Branch"),     "fieldname": "origin_branch",       "fieldtype": "Link",     "options": "Parcel Branch",   "width": 130},
		{"label": _("Destination"),       "fieldname": "destination_branch",  "fieldtype": "Link",     "options": "Parcel Branch",   "width": 130},
		{"label": _("Amount (KES)"),      "fieldname": "amount",              "fieldtype": "Currency",                              "width": 110},
		{"label": _("Manifest"),          "fieldname": "manifest",            "fieldtype": "Link",     "options": "Parcel Manifest", "width": 140},
		{"label": _("Invoice"),           "fieldname": "sales_invoice",       "fieldtype": "Link",     "options": "Sales Invoice",   "width": 140},
		{"label": _("Collected By"),      "fieldname": "collected_by",        "fieldtype": "Data",                                  "width": 120},
		{"label": _("Collection Time"),   "fieldname": "collection_time",     "fieldtype": "Datetime",                              "width": 150},
	]


def get_data(filters):
	conditions = ["p.docstatus = 1"]
	values = {}

	if filters.get("from_date"):
		conditions.append("DATE(p.creation) >= %(from_date)s")
		values["from_date"] = getdate(filters["from_date"])

	if filters.get("to_date"):
		conditions.append("DATE(p.creation) <= %(to_date)s")
		values["to_date"] = getdate(filters["to_date"])

	if filters.get("status"):
		conditions.append("p.status = %(status)s")
		values["status"] = filters["status"]

	if filters.get("payment_status"):
		conditions.append("p.payment_status = %(payment_status)s")
		values["payment_status"] = filters["payment_status"]

	if filters.get("origin_branch"):
		conditions.append("p.origin_branch = %(origin_branch)s")
		values["origin_branch"] = filters["origin_branch"]

	if filters.get("destination_branch"):
		conditions.append("p.destination_branch = %(destination_branch)s")
		values["destination_branch"] = filters["destination_branch"]

	if filters.get("customer"):
		conditions.append("p.customer = %(customer)s")
		values["customer"] = filters["customer"]

	where = " AND ".join(conditions)

	rows = frappe.db.sql(f"""
		SELECT
			p.name,
			DATE(p.creation) as creation,
			p.customer,
			p.sender_name,
			p.sender_phone,
			p.recipient_name,
			p.recipient_phone,
			p.origin_branch,
			p.destination_branch,
			p.status,
			p.payment_mode,
			p.payment_status,
			p.amount,
			pmi.parent as manifest,
			p.sales_invoice,
			p.collected_by,
			p.collection_time
		FROM `tabParcel` p
		LEFT JOIN `tabParcel Manifest Item` pmi ON pmi.parcel = p.name
		WHERE {where}
		ORDER BY p.creation DESC
	""", values, as_dict=True)

	return rows
