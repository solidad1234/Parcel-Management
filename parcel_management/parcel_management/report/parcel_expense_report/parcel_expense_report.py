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
		{"label": _("Date"),         "fieldname": "date",         "fieldtype": "Date",     "width": 100},
		{"label": _("Voucher Type"), "fieldname": "voucher_type", "fieldtype": "Data",     "width": 140},
		{"label": _("Voucher No"),   "fieldname": "voucher_no",   "fieldtype": "Dynamic Link", "options": "voucher_type", "width": 180},
		{"label": _("Party"),        "fieldname": "party",        "fieldtype": "Data",     "width": 180},
		{"label": _("Description"),  "fieldname": "description",  "fieldtype": "Data",     "width": 220},
		{"label": _("Amount (KES)"), "fieldname": "amount",       "fieldtype": "Currency", "width": 130},
	]


def get_data(filters):
	from_date = getdate(filters.get("from_date") or "2000-01-01")
	to_date = getdate(filters.get("to_date") or frappe.utils.today())
	voucher_type = filters.get("voucher_type")

	rows = []

	if not voucher_type or voucher_type == "Purchase Invoice":
		rows += _get_purchase_invoices(from_date, to_date)

	if not voucher_type or voucher_type == "Journal Entry":
		rows += _get_journal_entries(from_date, to_date)

	rows.sort(key=lambda r: r["date"])
	return rows


def _get_purchase_invoices(from_date, to_date):
	results = frappe.db.sql("""
		SELECT
			pi.posting_date  AS date,
			'Purchase Invoice' AS voucher_type,
			pi.name          AS voucher_no,
			pi.supplier      AS party,
			pi.supplier_name AS description,
			pi.grand_total   AS amount
		FROM `tabPurchase Invoice` pi
		WHERE pi.docstatus = 1
		  AND pi.for_courier_services = 1
		  AND pi.posting_date >= %(from_date)s
		  AND pi.posting_date <= %(to_date)s
		ORDER BY pi.posting_date
	""", {"from_date": from_date, "to_date": to_date}, as_dict=True)
	return results


def _get_journal_entries(from_date, to_date):
	results = frappe.db.sql("""
		SELECT
			je.posting_date  AS date,
			'Journal Entry'  AS voucher_type,
			je.name          AS voucher_no,
			je.pay_to_recd_from AS party,
			je.user_remark   AS description,
			je.total_debit   AS amount
		FROM `tabJournal Entry` je
		WHERE je.docstatus = 1
		  AND je.for_courier_services = 1
		  AND je.posting_date >= %(from_date)s
		  AND je.posting_date <= %(to_date)s
		ORDER BY je.posting_date
	""", {"from_date": from_date, "to_date": to_date}, as_dict=True)
	return results
