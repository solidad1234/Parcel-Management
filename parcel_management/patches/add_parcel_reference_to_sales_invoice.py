# Copyright (c) 2026, Solidad Kimeu and contributors
# Adds parcel_reference custom field to Sales Invoice

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


def execute():
	create_custom_fields({
		"Sales Invoice": [
			{
				"fieldname": "parcel_reference",
				"fieldtype": "Link",
				"options": "Parcel",
				"label": "Parcel Reference",
				"insert_after": "remarks",
				"read_only": 1,
				"in_standard_filter": 1,
				"is_system_generated": 0,
			}
		]
	})
