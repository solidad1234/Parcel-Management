# Copyright (c) 2026, Solidad Kimeu and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import getdate, today


def execute(filters=None):
	filters = filters or {}
	columns = get_columns()
	data = get_data(filters)
	return columns, data


def get_columns():
	return [
		{"label": _("Branch"),                "fieldname": "branch",          "fieldtype": "Link",    "options": "Parcel Branch", "width": 180},
		{"label": _("Arrived"),               "fieldname": "arrived",         "fieldtype": "Int",                                 "width": 90},
		{"label": _("Ready for Pickup"),      "fieldname": "ready",           "fieldtype": "Int",                                 "width": 130},
		{"label": _("Unclaimed"),             "fieldname": "unclaimed",       "fieldtype": "Int",                                 "width": 100},
		{"label": _("Collected (Period)"),    "fieldname": "collected",       "fieldtype": "Int",                                 "width": 130},
		{"label": _("Total Active"),          "fieldname": "total_active",    "fieldtype": "Int",                                 "width": 110},
		{"label": _("Revenue Pending (KES)"), "fieldname": "revenue_pending", "fieldtype": "Currency",                           "width": 160},
	]


def get_data(filters):
	from_date = getdate(filters.get("from_date") or today())
	to_date = getdate(filters.get("to_date") or today())

	conditions = ["p.docstatus = 1"]
	values = {
		"from_date": from_date,
		"to_date": to_date,
	}

	if filters.get("branch"):
		conditions.append("p.destination_branch = %(branch)s")
		values["branch"] = filters["branch"]

	where = " AND ".join(conditions)

	rows = frappe.db.sql(f"""
		SELECT
			p.destination_branch AS branch,
			SUM(CASE WHEN p.status = 'Arrived at Destination' THEN 1 ELSE 0 END) AS arrived,
			SUM(CASE WHEN p.status = 'Ready for Pickup' THEN 1 ELSE 0 END) AS ready,
			SUM(CASE WHEN p.status = 'Unclaimed' THEN 1 ELSE 0 END) AS unclaimed,
			SUM(CASE
				WHEN p.status = 'Collected'
				 AND DATE(p.collection_time) >= %(from_date)s
				 AND DATE(p.collection_time) <= %(to_date)s
				THEN 1 ELSE 0
			END) AS collected,
			SUM(CASE WHEN p.status IN ('Arrived at Destination','Ready for Pickup','Unclaimed') THEN 1 ELSE 0 END) AS total_active,
			SUM(CASE
				WHEN p.status IN ('Ready for Pickup','Unclaimed')
				 AND p.payment_status = 'Unpaid'
				THEN p.amount ELSE 0
			END) AS revenue_pending
		FROM `tabParcel` p
		WHERE {where}
		GROUP BY p.destination_branch
		ORDER BY total_active DESC
	""", values, as_dict=True)

	return rows
