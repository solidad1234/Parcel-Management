# Copyright (c) 2026, Solidad Kimeu and contributors
# Sets Parcel Waybill as the default print format for the Parcel DocType

import frappe


def execute():
	frappe.db.set_value("DocType", "Parcel", "default_print_format", "Parcel Waybill")
