# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import getdate, today, date_diff


def execute(filters=None):
	filters = filters or {}
	columns = get_columns()
	data = get_data(filters)
	return columns, data


def get_columns():
	return [
		{"label": _("Parcel #"),          "fieldname": "name",               "fieldtype": "Link",    "options": "Parcel",        "width": 140},
		{"label": _("Customer"),          "fieldname": "customer",           "fieldtype": "Link",    "options": "Customer",      "width": 150},
		{"label": _("Recipient"),         "fieldname": "recipient_name",     "fieldtype": "Data",                                "width": 130},
		{"label": _("Recipient Phone"),   "fieldname": "recipient_phone",    "fieldtype": "Data",                                "width": 120},
		{"label": _("Destination"),       "fieldname": "destination_branch", "fieldtype": "Link",    "options": "Parcel Branch", "width": 130},
		{"label": _("Parcel Status"),     "fieldname": "status",             "fieldtype": "Data",                                "width": 130},
		{"label": _("Payment Mode"),      "fieldname": "payment_mode",       "fieldtype": "Data",                                "width": 120},
		{"label": _("Amount (KES)"),      "fieldname": "amount",             "fieldtype": "Currency",                            "width": 110},
		{"label": _("Outstanding (KES)"), "fieldname": "outstanding_amount", "fieldtype": "Currency",                            "width": 120},
		{"label": _("Invoice"),           "fieldname": "sales_invoice",      "fieldtype": "Link",    "options": "Sales Invoice", "width": 140},
		{"label": _("Invoice Date"),      "fieldname": "posting_date",       "fieldtype": "Date",                                "width": 100},
		{"label": _("Days Outstanding"),  "fieldname": "days_outstanding",   "fieldtype": "Int",                                 "width": 110},
	]


def get_data(filters):
	conditions = [
		"p.docstatus = 1",
		"p.payment_status = 'Unpaid'",
		"p.sales_invoice IS NOT NULL",
		"p.sales_invoice != ''",
	]
	values = {}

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
			p.customer,
			p.recipient_name,
			p.recipient_phone,
			p.destination_branch,
			p.status,
			p.payment_mode,
			p.amount,
			si.outstanding_amount,
			p.sales_invoice,
			si.posting_date,
			DATEDIFF(CURDATE(), si.posting_date) AS days_outstanding
		FROM `tabParcel` p
		JOIN `tabSales Invoice` si ON si.name = p.sales_invoice
		WHERE {where}
		ORDER BY days_outstanding DESC
	""", values, as_dict=True)

	return rows
