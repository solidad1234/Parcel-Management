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
		{"label": _("Parcel #"),        "fieldname": "name",               "fieldtype": "Link",    "options": "Parcel",        "width": 140},
		{"label": _("Date"),            "fieldname": "posting_date",       "fieldtype": "Date",                                "width": 100},
		{"label": _("Status"),          "fieldname": "status",             "fieldtype": "Data",                                "width": 100},
		{"label": _("Customer"),        "fieldname": "customer",           "fieldtype": "Link",    "options": "Customer",      "width": 150},
		{"label": _("Sender"),          "fieldname": "sender_name",        "fieldtype": "Data",                                "width": 130},
		{"label": _("Sender Phone"),    "fieldname": "sender_phone",       "fieldtype": "Data",                                "width": 120},
		{"label": _("Recipient"),       "fieldname": "recipient_name",     "fieldtype": "Data",                                "width": 130},
		{"label": _("Recipient Phone"), "fieldname": "recipient_phone",    "fieldtype": "Data",                                "width": 120},
		{"label": _("Origin Branch"),   "fieldname": "origin_branch",      "fieldtype": "Link",    "options": "Parcel Branch", "width": 130},
		{"label": _("Destination"),     "fieldname": "destination_branch", "fieldtype": "Link",    "options": "Parcel Branch", "width": 130},
		{"label": _("Amount (KES)"),    "fieldname": "amount",             "fieldtype": "Currency",                            "width": 110},
		{"label": _("Days in Status"),  "fieldname": "days_in_status",     "fieldtype": "Int",                                 "width": 110},
	]


def get_data(filters):
	exception_statuses = ["Returned", "Lost", "Damaged", "Unclaimed"]

	conditions = ["p.docstatus = 1", "p.status IN %(statuses)s"]
	values = {"statuses": exception_statuses}

	if filters.get("status"):
		conditions = ["p.docstatus = 1", "p.status = %(status)s"]
		values = {"status": filters["status"]}

	if filters.get("from_date"):
		conditions.append("p.posting_date >= %(from_date)s")
		values["from_date"] = getdate(filters["from_date"])

	if filters.get("to_date"):
		conditions.append("p.posting_date <= %(to_date)s")
		values["to_date"] = getdate(filters["to_date"])

	if filters.get("destination_branch"):
		conditions.append("p.destination_branch = %(destination_branch)s")
		values["destination_branch"] = filters["destination_branch"]

	where = " AND ".join(conditions)

	rows = frappe.db.sql(f"""
		SELECT
			p.name,
			p.posting_date,
			p.status,
			p.customer,
			p.sender_name,
			p.sender_phone,
			p.recipient_name,
			p.recipient_phone,
			p.origin_branch,
			p.destination_branch,
			p.amount,
			DATEDIFF(CURDATE(), p.posting_date) AS days_in_status
		FROM `tabParcel` p
		WHERE {where}
		ORDER BY days_in_status DESC
	""", values, as_dict=True)

	return rows
